// -----------------------------------------------------------------------------
// The integration's runtime state: the cloud client, the last known mowers and
// the glue to Gladys (discovery, states, scene events). Handlers of index.js,
// scenes.js and widgets.js all go through it.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { ImowClient, MOWER_ACTIONS } from './imow.js';
import { buildDevice, buildStates, transitionEvents } from './mower.js';

const logger = createLogger({ name: 'imow' });
const POLL_TOLERANCE_MS = 30_000;

export class ImowService {
  constructor(gladys, { createClient } = {}) {
    this.gladys = gladys;
    this.createClient = createClient ?? ((config) => new ImowClient(config));
    this.config = null;
    this.client = null;
    this.mowers = new Map();
    this.lastRefresh = 0;
  }

  /** (Re)configure: a new client, and a fresh read on the next refresh. */
  configure(config) {
    this.config = config;
    this.client = config.email && config.password ? this.createClient(config) : null;
    this.mowers.clear();
    this.lastRefresh = 0;
  }

  get configured() {
    return this.client !== null;
  }

  discoveredDevices() {
    return [...this.mowers.values()].map((mower) => buildDevice(this.gladys, mower));
  }

  /** Read the cloud, publish what changed, fire the scene events. */
  async refresh() {
    if (!this.client) return [];
    const mowers = await this.client.listMowers();
    this.lastRefresh = Date.now();
    const known = this.mowers.size > 0;
    const added = mowers.some((mower) => !this.mowers.has(mower.id));
    const events = [];
    for (const mower of mowers) {
      const previous = this.mowers.get(mower.id);
      if (previous) events.push(...transitionEvents(this.gladys, previous, mower));
      this.mowers.set(mower.id, mower);
    }
    if (added) {
      await this.gladys.publishDiscoveredDevices(this.discoveredDevices());
    }
    // First read: states only, no event (a restart is not a mowing start).
    try {
      await this.gladys.publishChangedStates(
        mowers.flatMap((mower) => buildStates(this.gladys, mower)),
      );
    } catch (err) {
      // Devices the user has not created yet may refuse their states.
      logger.warn('States not published', err);
    }
    for (const { key, data } of events) {
      try {
        await this.gladys.publishSceneEvent(key, data);
      } catch (err) {
        logger.error(`Scene event ${key} refused`, err);
      }
    }
    logger.debug(`refresh: ${mowers.length} mower(s), known=${known}, events=${events.length}`);
    return mowers;
  }

  /** Poll from Gladys (once a minute): read at the configured pace. */
  async poll() {
    const due =
      Date.now() - this.lastRefresh >= this.config.poll_frequency * 1000 - POLL_TOLERANCE_MS;
    if (!due) return false;
    await this.refresh();
    return true;
  }

  mowerByExternalId(externalId) {
    for (const mower of this.mowers.values()) {
      if (this.gladys.externalIds('mower', mower.id).device === externalId) return mower;
    }
    return undefined;
  }

  async command(externalId, actionName) {
    const mower = this.mowerByExternalId(externalId);
    if (!mower) throw new Error(`Unknown mower ${externalId}`);
    await this.client.sendAction(mower.id, actionName);
    // The cloud takes a moment to reflect the command: the next poll shows it.
    return mower;
  }

  startMowing(externalId) {
    return this.command(externalId, MOWER_ACTIONS.START_MOWING);
  }

  returnToDock(externalId) {
    return this.command(externalId, MOWER_ACTIONS.TO_DOCKING);
  }
}
