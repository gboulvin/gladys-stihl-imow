// -----------------------------------------------------------------------------
// STIHL iMOW cloud client.
//
// STIHL publishes no official API: this follows the web app's API, as documented
// by the community `imow-webapi` library (OAuth form login on oauth2.imow.stihl.com,
// then a REST API on api.imow.stihl.com). It may change without notice, so
// everything that depends on that contract lives in THIS file: the endpoints,
// the action names and the state mapping. `fetch` is injectable, tests never
// touch the network.
// -----------------------------------------------------------------------------

export const OAUTH_URL = 'https://oauth2.imow.stihl.com';
export const API_URL = 'https://api.imow.stihl.com';
const APP_URL = 'https://app.imow.stihl.com';
const CLIENT_ID = '9526273B-1477-47C6-801C-4356F58EF883';

// `fetch` alone waits up to 5 minutes for a silent server: every request
// gives up after this delay.
export const REQUEST_TIMEOUT_MS = 15_000;

// Action names of POST /mower-actions/.
export const MOWER_ACTIONS = {
  START_MOWING: 'startMowing',
  TO_DOCKING: 'toDocking',
};

// Normalized mower states, the only ones the rest of the code knows.
export const MOWER_STATES = {
  MOWING: 'mowing',
  RETURNING: 'returning',
  DOCKED: 'docked',
  CHARGING: 'charging',
  PAUSED: 'paused',
  ERROR: 'error',
  UNKNOWN: 'unknown',
};

// `status.mainState` codes of the API, as far as the community documents them.
// To confirm against a real account: an unknown code falls back to `unknown`
// (and is shown as such), never to a guess.
const STATE_BY_MAIN_STATE = {
  0: MOWER_STATES.PAUSED,
  1: MOWER_STATES.MOWING,
  2: MOWER_STATES.RETURNING,
  3: MOWER_STATES.DOCKED,
  4: MOWER_STATES.CHARGING,
  5: MOWER_STATES.ERROR,
};

export class ImowError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ImowError';
    this.status = status;
  }
}

/**
 * Turn one raw mower of GET /mowers/ into the shape the integration uses.
 * Tolerant on purpose: a missing field becomes null, never a crash.
 */
export function parseMower(raw) {
  const status = raw.status ?? {};
  const main = status.mainState;
  const battery = Number(raw.batteryPercent ?? status.batteryPercent);
  let state = MOWER_STATES.UNKNOWN;
  if (typeof main === 'string') {
    state = Object.values(MOWER_STATES).includes(main.toLowerCase())
      ? main.toLowerCase()
      : MOWER_STATES.UNKNOWN;
  } else if (main in STATE_BY_MAIN_STATE) {
    state = STATE_BY_MAIN_STATE[main];
  }
  const extra = status.extraStatus;
  return {
    id: String(raw.externalId ?? raw.id),
    name: String(raw.name ?? raw.deviceModelDescription ?? 'iMOW'),
    model: raw.deviceModelDescription ? String(raw.deviceModelDescription) : null,
    state,
    mainState: main ?? null,
    error: state === MOWER_STATES.ERROR || (extra !== undefined && extra !== 0 && extra !== null),
    errorCode: extra ?? null,
    battery: Number.isFinite(battery) ? Math.min(100, Math.max(0, Math.round(battery))) : null,
  };
}

export class ImowClient {
  constructor({ email, password }, { fetchFn = globalThis.fetch } = {}) {
    this.email = email;
    this.password = password;
    this.fetch = fetchFn;
    this.token = null;
    this.expiresAt = 0;
  }

  /** Every HTTP exchange, with its deadline. */
  call(url, init = {}) {
    return this.fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  }

  /** Form login: CSRF page, credentials, then the token in a redirect fragment. */
  async login() {
    const redirect = encodeURIComponent(
      `${OAUTH_URL}/authorization/?clientId=${CLIENT_ID}&redirectUrl=${APP_URL}/authentication/success/&responseType=token`,
    );
    const page = await this.call(
      `${OAUTH_URL}/authentication/?lang=en_GB&authorizationRedirectUrl=${redirect}`,
    );
    if (!page.ok) throw new ImowError(`Login page unavailable (${page.status})`, page.status);
    const html = await page.text();
    const field = (name) =>
      html.match(new RegExp(`name="${name}"[^>]*value="([^"]*)"`))?.[1] ??
      html.match(new RegExp(`value="([^"]*)"[^>]*name="${name}"`))?.[1];
    const csrf = field('csrf-token');
    const requestId = field('requestId');
    if (!csrf || !requestId) throw new ImowError('Login form not recognized');

    const body = new URLSearchParams({
      mail: this.email,
      password: this.password,
      'csrf-token': csrf,
      requestId,
    });
    let res = await this.call(`${OAUTH_URL}/authentication/authenticate/?lang=en_GB`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      redirect: 'manual',
    });
    // Follow the redirects by hand: the token sits in a URL fragment, which
    // a followed fetch would drop.
    for (let hop = 0; hop < 8; hop += 1) {
      const location = res.headers.get('location');
      if (!location) break;
      const token = location.match(/access_token=([^&]+)/)?.[1];
      if (token) {
        const expires = Number(location.match(/expires_in=(\d+)/)?.[1] ?? 3600);
        this.token = decodeURIComponent(token);
        this.expiresAt = Date.now() + expires * 1000;
        return;
      }
      res = await this.call(new URL(location, OAUTH_URL).href, { redirect: 'manual' });
    }
    throw new ImowError('Login refused: check the e-mail and the password', 401);
  }

  async ensureToken() {
    // Renew a minute early.
    if (!this.token || Date.now() > this.expiresAt - 60_000) await this.login();
  }

  async request(path, options = {}) {
    await this.ensureToken();
    const send = () =>
      this.call(`${API_URL}${path}`, {
        ...options,
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${this.token}`,
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        },
      });
    let res = await send();
    if (res.status === 401) {
      this.token = null;
      await this.ensureToken();
      res = await send();
    }
    if (!res.ok) throw new ImowError(`STIHL iMOW API error (${res.status})`, res.status);
    return res;
  }

  async listMowers() {
    const res = await this.request('/mowers/');
    const list = await res.json();
    return (Array.isArray(list) ? list : []).map(parseMower);
  }

  async sendAction(mowerId, actionName) {
    // The API wants the mower's external id (16 characters or more).
    await this.request('/mower-actions/', {
      method: 'POST',
      body: JSON.stringify({ actionName, actionValue: mowerId }),
    });
  }
}
