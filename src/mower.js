// -----------------------------------------------------------------------------
// One STIHL mower seen as a Gladys device.
//
// The external id is built from the mower's cloud id (never its name, which the
// user can change): Gladys keys history, scenes and dashboards on it.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'mower';

// Feature keys are forever too.
export const FEATURE = { BATTERY: 'battery', MOWING: 'mowing', STATUS: 'status' };

// Scene trigger keys, as declared in the manifest `scene_triggers`.
export const TRIGGERS = {
  MOWING_STARTED: 'mowing_started',
  MOWER_DOCKED: 'mower_docked',
  MOWER_ERROR: 'mower_error',
  BATTERY_LOW: 'battery_low',
};
export const SCENE_TRIGGER_KEYS = Object.values(TRIGGERS);

export const BATTERY_LOW_THRESHOLD = 20;

export function buildDevice(gladys, mower) {
  const ids = gladys.externalIds(DEVICE_TYPE, mower.id);
  return {
    name: mower.name,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Battery',
        external_id: ids.feature(FEATURE.BATTERY),
        category: DEVICE_FEATURE_CATEGORIES.BATTERY,
        type: DEVICE_FEATURE_TYPES.BATTERY.INTEGER,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        // On = start mowing, off = go back to the dock.
        name: 'Mowing',
        external_id: ids.feature(FEATURE.MOWING),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Status',
        external_id: ids.feature(FEATURE.STATUS),
        category: DEVICE_FEATURE_CATEGORIES.TEXT,
        type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
        min: 0,
        max: 0,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

/** States to publish for a mower (publishChangedStates only sends changes). */
export function buildStates(gladys, mower) {
  const ids = gladys.externalIds(DEVICE_TYPE, mower.id);
  const states = [
    { device_feature_external_id: ids.feature(FEATURE.MOWING), state: isMowing(mower) ? 1 : 0 },
    {
      device_feature_external_id: ids.feature(FEATURE.STATUS),
      text: mower.error ? `${mower.state} (${mower.errorCode ?? '?'})` : mower.state,
    },
  ];
  if (mower.battery !== null) {
    states.push({ device_feature_external_id: ids.feature(FEATURE.BATTERY), state: mower.battery });
  }
  return states;
}

export const isMowing = (mower) => mower.state === 'mowing';

/**
 * Scene events a transition between two reads of the same mower fires.
 * One event per TRANSITION, never one per poll. `data` keys must be declared in
 * the trigger `fields`/`variables`; `device` is the device external_id.
 */
export function transitionEvents(gladys, previous, mower) {
  const device = gladys.externalIds(DEVICE_TYPE, mower.id).device;
  const data = { device, device_name: mower.name };
  const events = [];
  if (previous.state !== mower.state) {
    if (mower.state === 'mowing') events.push({ key: TRIGGERS.MOWING_STARTED, data });
    if (mower.state === 'docked' || mower.state === 'charging') {
      const wasAway = !['docked', 'charging'].includes(previous.state);
      if (wasAway) events.push({ key: TRIGGERS.MOWER_DOCKED, data });
    }
  }
  if (mower.error && !previous.error) {
    events.push({
      key: TRIGGERS.MOWER_ERROR,
      data: { ...data, error_code: String(mower.errorCode ?? mower.state) },
    });
  }
  const wasLow = previous.battery !== null && previous.battery <= BATTERY_LOW_THRESHOLD;
  if (mower.battery !== null && mower.battery <= BATTERY_LOW_THRESHOLD && !wasLow) {
    events.push({ key: TRIGGERS.BATTERY_LOW, data: { ...data, battery: mower.battery } });
  }
  return events;
}
