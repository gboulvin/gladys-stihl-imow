import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ImowClient, ImowError, MOWER_ACTIONS, parseMower } from '../src/imow.js';

const LOGIN_PAGE =
  '<input type="hidden" name="csrf-token" value="CSRF1"><input name="requestId" type="hidden" value="REQ1">';

// A scripted fetch: answers by method + URL fragment, records the calls.
function fakeFetch(handlers) {
  const calls = [];
  const fn = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    for (const [match, answer] of handlers) {
      if (
        String(url).includes(match) &&
        (!answer.method || answer.method === (options.method ?? 'GET'))
      ) {
        return answer.reply(url, options);
      }
    }
    throw new Error(`unexpected ${url}`);
  };
  fn.calls = calls;
  return fn;
}

const json = (body, status = 200) => ({
  ok: status < 400,
  status,
  headers: new Headers(),
  json: async () => body,
  text: async () => JSON.stringify(body),
});

function loginHandlers(token = 'TOKEN1') {
  return [
    [
      '/authentication/authenticate/',
      {
        method: 'POST',
        reply: () => ({
          ok: true,
          status: 302,
          headers: new Headers({
            location: `https://app.imow.stihl.com/#access_token=${token}&expires_in=7200`,
          }),
        }),
      },
    ],
    [
      '/authentication/?',
      {
        reply: () => ({
          ok: true,
          status: 200,
          headers: new Headers(),
          text: async () => LOGIN_PAGE,
        }),
      },
    ],
  ];
}

test('parseMower normalizes a raw mower and tolerates missing fields', () => {
  const mower = parseMower({
    externalId: 'ABCDEF0123456789',
    name: 'Garden',
    batteryPercent: 87.4,
    status: { mainState: 1, extraStatus: 0 },
  });
  assert.deepEqual(
    {
      id: mower.id,
      name: mower.name,
      battery: mower.battery,
      state: mower.state,
      error: mower.error,
    },
    { id: 'ABCDEF0123456789', name: 'Garden', battery: 87, state: 'mowing', error: false },
  );
  const bare = parseMower({ id: 'x' });
  assert.equal(bare.state, 'unknown');
  assert.equal(bare.battery, null);
  assert.equal(parseMower({ id: 'y', status: { mainState: 99 } }).state, 'unknown');
  assert.equal(parseMower({ id: 'z', status: { mainState: 'docked' } }).state, 'docked');
  assert.equal(parseMower({ id: 'e', status: { mainState: 3, extraStatus: 12 } }).error, true);
});

test('the client logs in with the CSRF form, then lists mowers with the bearer token', async () => {
  const fetchFn = fakeFetch([
    ...loginHandlers(),
    [
      '/mowers/',
      {
        reply: () =>
          json([{ externalId: 'ABCDEF0123456789', name: 'Garden', status: { mainState: 3 } }]),
      },
    ],
  ]);
  const client = new ImowClient({ email: 'a@b.c', password: 'pw' }, { fetchFn });
  const mowers = await client.listMowers();
  assert.equal(mowers[0].state, 'docked');
  const post = fetchFn.calls.find((c) => c.options.method === 'POST');
  assert.equal(post.options.body.get('csrf-token'), 'CSRF1');
  assert.equal(post.options.body.get('requestId'), 'REQ1');
  assert.equal(post.options.body.get('mail'), 'a@b.c');
  assert.equal(fetchFn.calls.at(-1).options.headers.Authorization, 'Bearer TOKEN1');
});

test('a refused login raises an ImowError', async () => {
  const handlers = loginHandlers();
  handlers[0][1].reply = () => ({ ok: true, status: 200, headers: new Headers() });
  const client = new ImowClient({ email: 'a', password: 'b' }, { fetchFn: fakeFetch(handlers) });
  await assert.rejects(client.login(), ImowError);
});

test('a 401 renews the token once and retries', async () => {
  let attempts = 0;
  const fetchFn = fakeFetch([
    ...loginHandlers(),
    ['/mowers/', { reply: () => (attempts++ === 0 ? json({}, 401) : json([])) }],
  ]);
  const client = new ImowClient({ email: 'a', password: 'b' }, { fetchFn });
  assert.deepEqual(await client.listMowers(), []);
  assert.equal(
    fetchFn.calls.filter((c) => c.options.method === 'POST' && c.url.includes('authenticate'))
      .length,
    2,
  );
});

test('sendAction posts the action name and the mower id', async () => {
  const fetchFn = fakeFetch([...loginHandlers(), ['/mower-actions/', { reply: () => json({}) }]]);
  const client = new ImowClient({ email: 'a', password: 'b' }, { fetchFn });
  await client.sendAction('ABCDEF0123456789', MOWER_ACTIONS.TO_DOCKING);
  const call = fetchFn.calls.at(-1);
  assert.deepEqual(JSON.parse(call.options.body), {
    actionName: 'toDocking',
    actionValue: 'ABCDEF0123456789',
  });
});

test('an API error surfaces its status', async () => {
  const fetchFn = fakeFetch([...loginHandlers(), ['/mowers/', { reply: () => json({}, 500) }]]);
  const client = new ImowClient({ email: 'a', password: 'b' }, { fetchFn });
  await assert.rejects(client.listMowers(), (err) => err.status === 500);
});

test('every request carries a deadline', async () => {
  const fetchFn = fakeFetch([...loginHandlers(), ['/mowers/', { reply: () => json([]) }]]);
  const client = new ImowClient({ email: 'a@b.c', password: 'pw' }, { fetchFn });
  await client.listMowers();
  assert.ok(fetchFn.calls.length >= 3);
  for (const call of fetchFn.calls) {
    assert.ok(call.options.signal instanceof AbortSignal);
  }
});
