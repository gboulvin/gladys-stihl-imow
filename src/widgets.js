// -----------------------------------------------------------------------------
// Dashboard widget: one card per mower with the live battery (bound to the
// device feature) and the state read from the cloud, plus a "return to dock"
// button. Content is declarative (see the SDK README).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { DEVICE_TYPE, FEATURE } from './mower.js';

const logger = createLogger({ name: 'widgets' });

export const MOWERS_WIDGET = 'mowers';
const ACTIONS = { RETURN_TO_DOCK: 'return_to_dock' };

const STATE_LABEL = {
  mowing: { en: 'Mowing', fr: 'Tonte en cours', de: 'Mäht', es: 'Cortando' },
  returning: {
    en: 'Returning to dock',
    fr: 'Retour à la base',
    de: 'Rückkehr zur Station',
    es: 'Volviendo a la base',
  },
  docked: { en: 'Docked', fr: 'À la base', de: 'In der Station', es: 'En la base' },
  charging: { en: 'Charging', fr: 'En charge', de: 'Lädt', es: 'Cargando' },
  paused: { en: 'Paused', fr: 'En pause', de: 'Pausiert', es: 'En pausa' },
  error: { en: 'Error', fr: 'Erreur', de: 'Fehler', es: 'Error' },
  unknown: { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' },
};

const STATE_COLOR = {
  mowing: WIDGET_COLORS.SUCCESS,
  returning: WIDGET_COLORS.INFO,
  docked: WIDGET_COLORS.NEUTRAL,
  charging: WIDGET_COLORS.INFO,
  paused: WIDGET_COLORS.WARNING,
  error: WIDGET_COLORS.DANGER,
  unknown: WIDGET_COLORS.NEUTRAL,
};

export const WIDGETS = {
  [MOWERS_WIDGET]: {
    async get(gladys, { service }) {
      logger.debug(`onWidgetGet <- ${MOWERS_WIDGET}`);
      const mowers = [...service.mowers.values()];
      if (mowers.length === 0) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: {
                en: 'No mower yet: add your STIHL account and create the devices.',
                fr: 'Aucune tondeuse : renseignez votre compte STIHL et créez les appareils.',
                de: 'Noch kein Mähroboter: STIHL-Konto eintragen und Geräte anlegen.',
                es: 'Aún no hay cortacésped: añade tu cuenta STIHL y crea los dispositivos.',
              },
            },
          ],
        };
      }
      const components = [];
      for (const mower of mowers) {
        const ids = gladys.externalIds(DEVICE_TYPE, mower.id);
        components.push(
          {
            type: 'value',
            label: mower.name,
            icon: 'battery',
            device_feature: ids.feature(FEATURE.BATTERY),
          },
          {
            type: 'status',
            items: [
              {
                label: mower.name,
                icon: 'activity',
                value: STATE_LABEL[mower.state] ?? STATE_LABEL.unknown,
                color: STATE_COLOR[mower.state] ?? WIDGET_COLORS.NEUTRAL,
              },
            ],
          },
          {
            type: 'button',
            label: {
              en: 'Return to dock',
              fr: 'Retour à la base',
              de: 'Zur Station',
              es: 'Volver a la base',
            },
            icon: 'home',
            style: 'secondary',
            action: { key: ACTIONS.RETURN_TO_DOCK, params: { device: ids.device } },
          },
        );
      }
      return { ttl_seconds: 300, components };
    },

    async action(gladys, { actionKey, params, service }) {
      logger.info(`onWidgetAction <- ${MOWERS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.RETURN_TO_DOCK) {
        await service.returnToDock(params.device);
        return {
          en: 'The mower is going back to its dock.',
          fr: 'La tondeuse retourne à sa base.',
          de: 'Der Mähroboter fährt zur Station.',
          es: 'El cortacésped vuelve a su base.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull the widgets now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
