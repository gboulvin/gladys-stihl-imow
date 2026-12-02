// -----------------------------------------------------------------------------
// Entry point: SDK wiring only. Handlers are registered BEFORE connect(); the
// logic lives in src/ (service.js, imow.js, mower.js, scenes.js, widgets.js).
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the environment.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { ImowService } from './src/service.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';
import { MOWER_ACTIONS } from './src/imow.js';

const gladys = new GladysIntegration();
const service = new ImowService(gladys);
service.configure(normalizeConfig());

const MISSING_CREDENTIALS = {
  en: 'Enter the e-mail and password of your STIHL account.',
  fr: 'Renseignez l’e-mail et le mot de passe de votre compte STIHL.',
  de: 'Gib E-Mail und Passwort deines STIHL-Kontos ein.',
  es: 'Introduce el correo y la contraseña de tu cuenta STIHL.',
};
const CLOUD_FAILED = {
  en: 'STIHL cloud unreachable or login refused, check the logs.',
  fr: 'Cloud STIHL injoignable ou connexion refusée, consultez les logs.',
  de: 'STIHL-Cloud nicht erreichbar oder Anmeldung abgelehnt, Logs prüfen.',
  es: 'Nube STIHL inaccesible o inicio de sesión rechazado, revisa los logs.',
};

// Read the cloud and reflect the outcome in the Configuration screen.
async function syncWithCloud() {
  if (!service.configured) {
    await gladys.setConnectionStatus(false, MISSING_CREDENTIALS);
    return;
  }
  try {
    await service.refresh();
    await gladys.setConnectionStatus(true);
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Cloud read failed', err);
    await gladys.setConnectionStatus(false, CLOUD_FAILED).catch(() => {});
  }
}

// Discovery: the mowers of the STIHL account.
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> reading the STIHL cloud');
  await service.refresh();
  await gladys.publishDiscoveredDevices(service.discoveredDevices());
});

// Command: the "Mowing" switch (on = start, off = back to the dock).
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  if (!feature.external_id.endsWith(':mowing')) {
    throw new Error(`Feature ${feature.external_id} is read-only`);
  }
  await service.command(
    device.external_id,
    value === 1 ? MOWER_ACTIONS.START_MOWING : MOWER_ACTIONS.TO_DOCKING,
  );
});

// Gladys polls once a minute; the service reads the cloud at the user's pace.
gladys.onPoll(async () => {
  try {
    await service.poll();
  } catch (err) {
    logger.error('Poll failed', err);
    throw err;
  }
});

// Manifest action: the "Test the connection" button of the Configuration screen.
gladys.onAction('test_connection', async () => {
  if (!service.configured) return MISSING_CREDENTIALS;
  const mowers = await service.refresh();
  return {
    en: `Connected: ${mowers.length} mower(s) found.`,
    fr: `Connecté : ${mowers.length} tondeuse(s) trouvée(s).`,
    de: `Verbunden: ${mowers.length} Mähroboter gefunden.`,
    es: `Conectado: ${mowers.length} cortacésped(es) encontrado(s).`,
  };
});

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, service }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, service }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, service }),
    );
  }
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  service.configure(normalizeConfig(newConfig));
  await syncWithCloud();
});

gladys.on('connected', async () => {
  try {
    service.configure(normalizeConfig(await gladys.getConfig()));
    await syncWithCloud();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys.setConnectionStatus(false, CLOUD_FAILED).catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the STIHL iMOW integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
