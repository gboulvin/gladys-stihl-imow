// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. Defaults MUST stay consistent with the manifest defaults
// (checked by test/manifest.test.js). The credentials have no default.
// -----------------------------------------------------------------------------

export const DEFAULT_CONFIG = {
  // Seconds between two reads of the cloud. Gladys polls at most once a minute;
  // the cloud is read at this pace (a floor keeps us polite with STIHL's API).
  poll_frequency: 300,
};

export const MIN_POLL_FREQUENCY = 60;

/**
 * Merge the user config with the defaults and force the types (a form can
 * deliver strings).
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    email: String(raw.email ?? '').trim(),
    password: String(raw.password ?? ''),
    poll_frequency: Number.isFinite(frequency)
      ? Math.max(MIN_POLL_FREQUENCY, frequency)
      : DEFAULT_CONFIG.poll_frequency,
  };
}
