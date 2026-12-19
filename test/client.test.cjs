'use strict';
/* Offline tests: fetch is replaced by a fake, so no key and no credits are used. Run: npm test */
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SocialLens, APIError, APIConnectionError, AuthenticationError, InsufficientCreditsError,
  NotAvailableError, RateLimitError, SourceUnavailableError, AccountBusyError, PLATFORMS, CORE_PLATFORMS, COVERAGE,
} = require('../src/index.cjs');

const PROFILE = {
  exists: true, username: 'nasa', platform: 'instagram', private: false,
  followers: 104237805, is_exact: true,
  fetched_at: '2026-11-24T19:35:58Z', credits: { source: 'paid', charged: 1, balance: 7999 },
};

function reply(status, body, headers = {}) {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    status,
    headers: { get: (name) => (name.toLowerCase() in lower ? lower[name.toLowerCase()] : null) },
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  };
}

function clientWith(replies, options = {}) {
  const calls = [];
  const waits = [];
  const queue = [...replies];
  const fetch = async (url, init) => {
    calls.push({ url: new URL(url), init });
    const next = queue.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  const client = new SocialLens('YOUR_API_KEY', { fetch, sleep: async (ms) => { waits.push(ms); }, ...options });
  return { client, calls, waits };
}

test('profile sends the documented request', async () => {
  const { client, calls } = clientWith([reply(200, PROFILE)]);
  const data = await client.profile('instagram', 'nasa');
  assert.equal(data.followers, 104237805);
  assert.equal(calls[0].url.origin + calls[0].url.pathname, 'https://api.sociallens.dev/v1/profile');
  assert.deepEqual(Object.fromEntries(calls[0].url.searchParams), { platform: 'instagram', username: 'nasa' });
  assert.equal(calls[0].init.headers.Authorization, 'Bearer YOUR_API_KEY');
});

test('optional parameters and paths', async () => {
  const ok = reply(200, { exists: true });
  const { client, calls } = clientWith([ok, ok, ok, ok, ok, ok, reply(200, { ok: true, user_id: 1 })]);
  await client.profile('linkedin', 'shopify', { type: 'company', fresh: true, cacheMaxAge: '1d' });
  assert.deepEqual(Object.fromEntries(calls[0].url.searchParams),
    { platform: 'linkedin', username: 'shopify', type: 'company', fresh: '1', cache_max_age: '1d' });
  await client.profilePosts('tiktok', 'nasa', { limit: 5 });
  assert.equal(calls[1].url.pathname, '/v1/profile-posts');
  assert.equal(calls[1].url.searchParams.get('limit'), '5');
  await client.post('tiktok', 'https://www.tiktok.com/@tiktok/video/7106594312292453675');
  assert.equal(calls[2].url.searchParams.get('url'), 'https://www.tiktok.com/@tiktok/video/7106594312292453675');
  await client.postComments('reddit', 'https://www.reddit.com/r/science/comments/abc/x/', { limit: 20 });
  assert.equal(calls[3].url.pathname, '/v1/post-comments');
  await client.followers('nasa', { cursor: 'abc' });
  assert.deepEqual(Object.fromEntries(calls[4].url.searchParams), { platform: 'tiktok', username: 'nasa', cursor: 'abc' });
  await client.following('nasa');
  assert.equal(calls[5].url.pathname, '/v1/following');
  assert.equal((await client.ping()).ok, true);
  assert.equal(calls[6].url.pathname, '/v1/ping');
});

test('exists false is a result, not an error', async () => {
  const { client } = clientWith([reply(200, { exists: false, username: 'nope', platform: 'tiktok' })]);
  assert.equal((await client.profile('tiktok', 'nope')).exists, false);
});

test('error statuses map to error classes', async () => {
  const { client } = clientWith([
    reply(401, { error: 'invalid_token', message: 'API key missing, invalid or revoked.' }),
    reply(402, { error: 'no_credits', message: 'No credits left.' }),
    reply(501, { error: 'platform_not_available', message: 'Not available.' }),
  ]);
  await assert.rejects(client.ping(), (e) => e instanceof AuthenticationError && e.status === 401 && e.code === 'invalid_token');
  await assert.rejects(client.profile('tiktok', 'nasa'), InsufficientCreditsError);
  await assert.rejects(client.followers('nasa', { platform: 'instagram' }), NotAvailableError);
});

test('rate limit is retried using Retry-After', async () => {
  const { client, calls, waits } = clientWith([
    reply(429, { error: 'rate_limited', message: 'Too many requests.', retry_after: 7 }, { 'Retry-After': '7' }),
    reply(200, PROFILE),
  ]);
  const data = await client.profile('instagram', 'nasa');
  assert.equal(data.exists, true);
  assert.equal(calls.length, 2);
  assert.deepEqual(waits, [7000]);
});

test('source unavailable after retries', async () => {
  const down = () => reply(503, { error: 'source_unavailable', message: 'Source unavailable right now.' }, { 'Retry-After': '30' });
  const { client, calls, waits } = clientWith([down(), down(), down()]);
  await assert.rejects(client.profile('instagram', 'nasa'), (e) => e instanceof SourceUnavailableError && e.retryAfter === 30);
  assert.equal(calls.length, 3);
  assert.equal(waits.length, 2);
});

test('no retries when maxRetries is 0', async () => {
  const { client, calls } = clientWith([reply(409, { error: 'account_busy', message: 'Busy.' }),
    reply(429, { error: 'rate_limited', message: 'Too many.' })], { maxRetries: 0 });
  await assert.rejects(client.profile('instagram', 'nasa'), AccountBusyError);
  await assert.rejects(client.profile('instagram', 'nasa'), RateLimitError);
  assert.equal(calls.length, 2);
});

test('network error is not retried', async () => {
  const { client, calls } = clientWith([new Error('boom')]);
  await assert.rejects(client.profile('instagram', 'nasa'), APIConnectionError);
  assert.equal(calls.length, 1);
});

test('non JSON error body', async () => {
  const { client } = clientWith([reply(500, '<html>error</html>')]);
  await assert.rejects(client.profile('instagram', 'nasa'), (e) => e instanceof APIError && e.status === 500 && e.code === null);
});

test('key handling', () => {
  const saved = { a: process.env.SOCIALLENS_API_KEY, b: process.env.SOCIALLENS_KEY };
  delete process.env.SOCIALLENS_API_KEY;
  delete process.env.SOCIALLENS_KEY;
  assert.throws(() => new SocialLens(undefined, { fetch: async () => reply(200, {}) }), /No API key/);
  process.env.SOCIALLENS_API_KEY = 'YOUR_API_KEY';
  const client = new SocialLens(undefined, { fetch: async () => reply(200, {}) });
  assert.ok(!JSON.stringify(client).includes('YOUR_API_KEY'));
  if (saved.a === undefined) delete process.env.SOCIALLENS_API_KEY; else process.env.SOCIALLENS_API_KEY = saved.a;
  if (saved.b !== undefined) process.env.SOCIALLENS_KEY = saved.b;
});

test('coverage constants', () => {
  assert.equal(PLATFORMS.length, 17);
  assert.equal(CORE_PLATFORMS.length, 9);
  assert.ok(PLATFORMS.includes('telegram') && PLATFORMS.includes('spotify'));
  assert.equal(COVERAGE.post.length, 8);
  assert.ok(!COVERAGE.post.includes('linkedin'));
  assert.deepEqual([...COVERAGE.profilePosts], [...CORE_PLATFORMS]);
  assert.deepEqual([...COVERAGE.postComments].sort(), ['facebook', 'instagram', 'reddit', 'tiktok', 'youtube']);
  assert.deepEqual([...COVERAGE.followers], ['tiktok']);
  assert.deepEqual([...COVERAGE.search].sort(), ['instagram', 'reddit', 'threads', 'tiktok', 'x', 'youtube']);
  assert.deepEqual([...COVERAGE.demographics], ['tiktok']);
  assert.ok(COVERAGE.adsSearch.includes('google') && COVERAGE.postTranscript.includes('rumble'));
});

test('new endpoints send the documented request', async () => {
  const ok = reply(200, { exists: true });
  const { client, calls } = clientWith([ok, ok, ok, ok, ok]);
  await client.search('tiktok', 'nike', { type: 'users', cursor: 'c1' });
  assert.equal(calls[0].url.pathname, '/v1/search');
  assert.deepEqual(Object.fromEntries(calls[0].url.searchParams), { platform: 'tiktok', query: 'nike', type: 'users', cursor: 'c1' });
  await client.postTranscript('youtube', 'https://youtu.be/x');
  assert.equal(calls[1].url.pathname, '/v1/post-transcript');
  assert.equal(calls[1].url.searchParams.get('url'), 'https://youtu.be/x');
  await client.demographics('tiktok', 'nike');
  assert.equal(calls[2].url.pathname, '/v1/demographics');
  await client.emails('instagram', 'garyvee');
  assert.equal(calls[3].url.pathname, '/v1/emails');
  await client.adsSearch('facebook', 'nike', { country: 'US' });
  assert.equal(calls[4].url.pathname, '/v1/ads-search');
  assert.deepEqual(Object.fromEntries(calls[4].url.searchParams), { platform: 'facebook', query: 'nike', country: 'US' });
});

test('profiles posts a JSON body and sends no query string', async () => {
  const batch = reply(200, { platform: 'instagram', requested: 2, results: [], summary: {}, credits: {}, stopped_reason: null, fetched_at: 'x' });
  const { client, calls } = clientWith([batch, batch, batch]);
  await client.profiles('instagram', ['nasa', 'natgeo'], { fresh: true, cacheMaxAge: '7d' });
  assert.equal(calls[0].url.pathname, '/v1/profiles');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal([...calls[0].url.searchParams].length, 0);
  assert.equal(calls[0].init.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(calls[0].init.body), { platform: 'instagram', usernames: ['nasa', 'natgeo'], fresh: 1, cache_max_age: '7d' });
  // a delimited string passes through unchanged; fresh/cacheMaxAge omitted when not set
  await client.profiles('tiktok', 'nasa, natgeo');
  assert.deepEqual(JSON.parse(calls[1].init.body), { platform: 'tiktok', usernames: 'nasa, natgeo' });
  // bulk coverage is the 7 bulk platforms
  assert.deepEqual([...COVERAGE.profiles], ['tiktok', 'instagram', 'youtube', 'x', 'facebook', 'threads', 'pinterest']);
});
