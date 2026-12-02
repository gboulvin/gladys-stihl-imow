// -----------------------------------------------------------------------------
// Scene actions, declared in the manifest `scene_actions` and registered by
// index.js. Fields arrive resolved (`device` is a device external_id). Throwing
// fails this action only. Never fire a scene event as a consequence of an
// action (loop risk): the poll fires them when the mower really changes.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async start_mowing(gladys, { fields, service }) {
    logger.info(`Scene action start_mowing <- ${fields.device}`);
    await service.startMowing(fields.device);
    return { sent: true };
  },
  async return_to_dock(gladys, { fields, service }) {
    logger.info(`Scene action return_to_dock <- ${fields.device}`);
    await service.returnToDock(fields.device);
    return { sent: true };
  },
  async refresh(gladys, { service }) {
    const mowers = await service.refresh();
    return { mowers: mowers.length };
  },
};
