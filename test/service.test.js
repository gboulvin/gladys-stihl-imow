import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { DEFAULT_CONFIG, normalizeConfig } from '../src/config.js';
import { ImowService } from '../src/service.js';
import { MOWER_ACTIONS, parseMower } from '../src/imow.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { MOWERS_WIDGET, WIDGETS } from '../src/widgets.js';
import { TRIGGERS, buildDevice, buildStates, transitionEvents } from '../src/mower.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const keysOf = (list) => (list ?? []).map((e) => e.key);

const raw = (overrides = {}) => ({
  externalId: 'ABCDEF0123456789',
  name: 'Garden',
  batteryPercent: 80,
  status: { mainState: 3, extraStatus: 0 },
  ...overrides,
});

function setup(reads) {
  const gladys = createFakeGladys();
  const sent = [];
  const queue = [...reads];
  const client = {
    listMowers: async () => (queue.length > 1 ? queue.shift() : queue[0]).map(parseMower),
    sendAction: async (id, action) => sent.push({ id, action }),
  };
  const service = new ImowService(gladys, { createClient: () => client });
  service.configure(normalizeConfig({ email: 'a@b.c', password: 'pw' }));
  return { gladys, service, sent };
}

test('config: defaults, coercion and the poll floor', () => {
  assert.equal(normalizeConfig({}).poll_frequency, DEFAULT_CONFIG.poll_frequency);
  assert.equal(normalizeConfig({ poll_frequency: '10' }).poll_frequency, 60);
  assert.equal(normalizeConfig({ email: ' a@b.c ' }).email, 'a@b.c');
});

test('Gladys accepts the discovery payload, features carry every column', async () => {
  const { gladys, service } = setup([[raw()]]);
  await service.refresh();
  await gladys.publishDiscoveredDevices(service.discoveredDevices());
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  for (const feature of buildDevice(gladys, parseMower(raw())).features) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.external_id}: ${key}`);
    }
    assert.ok(feature.min <= feature.max);
  }
});

test('the external id comes from the cloud id, not the name', () => {
  const gladys = createFakeGladys();
  const a = buildDevice(gladys, parseMower(raw({ name: 'One' })));
  const b = buildDevice(gladys, parseMower(raw({ name: 'Two' })));
  assert.equal(a.external_id, b.external_id);
});

test('refresh publishes states, and no scene event on the first read', async () => {
  const { gladys, service } = setup([[raw({ status: { mainState: 1 } })]]);
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0);
  const states = gladys.fake.states;
  assert.ok(states.some((s) => s.text === 'mowing'));
  assert.ok(states.some((s) => s.state === 80));
});

test('transitions fire each declared trigger once, with declared data keys', async () => {
  const { gladys, service } = setup([
    [raw({ status: { mainState: 3 }, batteryPercent: 50 })],
    [raw({ status: { mainState: 1 }, batteryPercent: 50 })],
    [raw({ status: { mainState: 5, extraStatus: 7 }, batteryPercent: 15 })],
    [raw({ status: { mainState: 5, extraStatus: 7 }, batteryPercent: 14 })],
    [raw({ status: { mainState: 3 }, batteryPercent: 14 })],
  ]);
  for (let i = 0; i < 5; i += 1) await service.refresh();
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    [TRIGGERS.MOWING_STARTED, TRIGGERS.MOWER_ERROR, TRIGGERS.BATTERY_LOW, TRIGGERS.MOWER_DOCKED],
  );
  for (const { key, data } of gladys.fake.sceneEvents) {
    const decl = manifest.scene_triggers.find((t) => t.key === key);
    const declared = [...keysOf(decl.fields), ...keysOf(decl.variables)];
    for (const k of Object.keys(data)) assert.ok(declared.includes(k), `${key}.${k} undeclared`);
  }
});

test('transitionEvents ignores an unchanged mower', () => {
  const gladys = createFakeGladys();
  const m = parseMower(raw());
  assert.deepEqual(transitionEvents(gladys, m, m), []);
  assert.equal(buildStates(gladys, parseMower({ id: 'x' })).length, 2, 'no battery, no state');
});

test('poll reads at the configured pace', async () => {
  const { service } = setup([[raw()]]);
  assert.equal(await service.poll(), true);
  assert.equal(await service.poll(), false, 'not due yet');
});

test('an unconfigured service does nothing', async () => {
  const gladys = createFakeGladys();
  const service = new ImowService(gladys);
  service.configure(normalizeConfig());
  assert.equal(service.configured, false);
  assert.deepEqual(await service.refresh(), []);
});

test('scene actions send the command and return declared outputs', async () => {
  const { gladys, service, sent } = setup([[raw()]]);
  await service.refresh();
  const device = buildDevice(gladys, parseMower(raw())).external_id;
  const started = await SCENE_ACTIONS.start_mowing(gladys, { fields: { device }, service });
  const docked = await SCENE_ACTIONS.return_to_dock(gladys, { fields: { device }, service });
  const refreshed = await SCENE_ACTIONS.refresh(gladys, { fields: {}, service });
  assert.deepEqual(
    sent.map((s) => s.action),
    [MOWER_ACTIONS.START_MOWING, MOWER_ACTIONS.TO_DOCKING],
  );
  assert.equal(refreshed.mowers, 1);
  for (const [key, outputs] of [
    ['start_mowing', started],
    ['return_to_dock', docked],
    ['refresh', refreshed],
  ]) {
    const declared = keysOf(manifest.scene_actions.find((a) => a.key === key).outputs);
    for (const out of Object.keys(outputs)) assert.ok(declared.includes(out), `${key}.${out}`);
  }
  await assert.rejects(SCENE_ACTIONS.start_mowing(gladys, { fields: { device: 'nope' }, service }));
});

test('the widget content is valid, bound to real features, and its button works', async () => {
  const { gladys, service, sent } = setup([[raw()]]);
  const widget = WIDGETS[MOWERS_WIDGET];
  assert.deepEqual(validateWidgetContent(await widget.get(gladys, { service })), [], 'empty state');
  await service.refresh();
  const content = await widget.get(gladys, { service });
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = new Set(
    buildDevice(gladys, parseMower(raw())).features.map((f) => f.external_id),
  );
  const tiles = content.components.filter((c) => c.device_feature);
  assert.ok(tiles.length > 0);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature));
  const { action } = content.components.find((c) => c.type === 'button');
  const toast = await widget.action(gladys, {
    actionKey: action.key,
    params: action.params,
    service,
  });
  assert.ok(toast.en);
  assert.equal(sent[0].action, MOWER_ACTIONS.TO_DOCKING);
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', params: {}, service }));
});
