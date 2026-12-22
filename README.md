# SocialLens Node.js SDK

Official Node.js client for the [SocialLens API](https://sociallens.dev/docs). It reads public profiles from 17 social networks, plus posts, comments, search, ad library, video transcripts, creator emails and audience demographics, and returns the API's JSON unchanged.

- One request format for every network.
- Public data only. No login to any social account.
- Pay as you go: 1 credit per delivered read, and errors are never charged. A new account starts with 250 free reads, no card.
- Zero dependencies. ESM and CommonJS. TypeScript types included.

## Install

```bash
npm install sociallens
```

Node 18 or newer (it uses the built in `fetch`).

## Quickstart

```js
import { SocialLens } from 'sociallens';

const client = new SocialLens('YOUR_API_KEY'); // or set SOCIALLENS_API_KEY and call new SocialLens()

const profile = await client.profile('instagram', 'nasa');

const batch = await client.profiles('instagram', ['nasa', 'natgeo']); // up to 25 in one call
for (const item of batch.results) console.log(item.status, item.username, item.followers);
console.log(profile.followers, profile.is_exact);

const post = await client.post('tiktok', 'https://www.tiktok.com/@tiktok/video/7106594312292453675');
console.log(post.likes, post.views, post.comments);

const page = await client.profilePosts('youtube', 'mkbhd', { limit: 5 });
for (const item of page.posts) {
  console.log(item.published_at, item.likes, item.views);
}

const ads = await client.adsSearch('facebook', 'nike'); // ad library: Facebook, LinkedIn, TikTok, Google
console.log(ads.count, 'ads found');
```

CommonJS works too:

```js
const { SocialLens } = require('sociallens');
```

Get a free key at https://sociallens.dev/register. Keep the key on the server: do not ship it in browser code.

## Cookbook

Task-focused recipes in curl, Python and Node (exact follower counts, bulk profiles, posts and
engagement, search, transcripts, creator emails, ad library, and wiring the MCP server into an
assistant) are in [COOKBOOK.md](COOKBOOK.md).

## Methods

| Method | Endpoint | Networks |
| --- | --- | --- |
| `ping()` | `GET /v1/ping` | Checks the key. Free |
| `profile(platform, username, options)` | `GET /v1/profile` | All 17 |
| `profiles(platform, usernames, options)` | `POST /v1/profiles` | Up to 25 per call: TikTok, Instagram, YouTube, X, Facebook, Threads, Pinterest |
| `post(platform, url, options)` | `GET /v1/post` | All except LinkedIn (8) |
| `profilePosts(platform, username, options)` | `GET /v1/profile-posts` | 9 core networks |
| `postComments(platform, url, options)` | `GET /v1/post-comments` | TikTok, Instagram, YouTube, Facebook, Reddit |
| `followers(username, options)` | `GET /v1/followers` | TikTok |
| `following(username, options)` | `GET /v1/following` | TikTok |
| `search(platform, query, options)` | `GET /v1/search` | TikTok, Instagram, Threads (users); TikTok, YouTube, X, Reddit (videos) |
| `postTranscript(platform, url, options)` | `GET /v1/post-transcript` | YouTube, TikTok, Instagram, X, Reddit, Facebook, Rumble |
| `demographics(platform, username, options)` | `GET /v1/demographics` | TikTok |
| `emails(platform, username, options)` | `GET /v1/emails` | Instagram, TikTok, YouTube, X, Facebook (2 credits) |
| `adsSearch(platform, query, options)` | `GET /v1/ads-search` | Facebook, LinkedIn, TikTok, Google |

`profile` accepts all 17 networks: `tiktok`, `instagram`, `youtube`, `facebook`, `x`, `reddit`, `linkedin`, `threads`, `pinterest`, `telegram`, `bluesky`, `truthsocial`, `cosmos`, `soundcloud`, `kwai`, `github`, `spotify`. The 8 newest support the profile endpoint only; the richer endpoints cover the 9 core networks (exported as `CORE_PLATFORMS`). The full list is `PLATFORMS`, and `COVERAGE` maps each method to the networks it supports.

Options:

- `fresh: true` skips the short read cache.
- `cacheMaxAge: '1d'` (or `3d`, `7d`, `14d`, `30d`) lets the source answer from its own stored copy.
- `limit` on `profilePosts` (1 to 50, default 10) and `postComments` (1 to 100, default 20). It trims the page.
- `type: 'person'` on `profile` reads a LinkedIn person when the username is a name. The default is a company. A full LinkedIn URL needs no `type`.
- `type: 'users'` (default) or `type: 'videos'` on `search`.
- `country: 'US'` on `adsSearch` filters Facebook ads by market (a two letter code, Facebook only).
- `cursor` on `followers`, `following`, `search` and `adsSearch`: the `next_cursor` or `cursor` of the previous page.

`username` is the public handle, with or without the `@`. On Reddit it is the subreddit name. Facebook and LinkedIn also accept the full URL.

## Reading the result

Every method resolves to the JSON body, unchanged. Field names are the API's own, in snake case. The field reference is in the [API documentation](https://sociallens.dev/docs).

```js
const profile = await client.profile('tiktok', 'some_handle');

if (!profile.exists) {
  console.log('No such profile'); // a delivered answer, not an error
} else if (profile.private) {
  console.log('Private profile');
} else {
  console.log(profile.followers); // exact when profile.is_exact is true
}
```

- `exists: false` is a result, not an exception.
- `is_exact` is `false` when the network only publishes a rounded number, for example YouTube subscribers.
- `followers_rounded` is the figure the public page shows. It is returned only when it differs from `followers` (for example TikTok, where the page shows 97.1M while `followers` is exact); when the two would be equal it is omitted, so read `followers`.
- A counter the network does not publish is `null`, never `0`.
- `fetched_at` is the time of the read, in UTC.
- `credits` shows what the call charged and the balance left.

Two networks answer `profile` with a different shape. `client.profile('reddit', 'science')` resolves to a subreddit with `active_users` (weekly) and `weekly_contributions`, because Reddit has no follower count. `client.profile('linkedin', 'shopify')` resolves to a company with `followers` and `employee_count`.

## Errors

An error status rejects with an error object. No error status is ever charged.

| Error class | Status and code |
| --- | --- |
| `BadRequestError` | 400 `bad_request` |
| `AuthenticationError` | 401 `invalid_token` |
| `InsufficientCreditsError` | 402 `no_credits`, `free_tier_exhausted` |
| `PermissionDeniedError` | 403 `email_not_verified` |
| `AccountBusyError` | 409 `account_busy` |
| `RateLimitError` | 429 `rate_limited` |
| `NotAvailableError` | 501 `platform_not_available` |
| `SourceUnavailableError` | 503 `source_unavailable` |
| `APIConnectionError` | No HTTP answer: network error or timeout |

All HTTP errors extend `APIError` and carry `status`, `code`, `message`, `body` and `retryAfter` (seconds). Everything extends `SocialLensError`.

```js
import { SocialLens, APIError, RateLimitError } from 'sociallens';

const client = new SocialLens('YOUR_API_KEY');

try {
  const data = await client.profile('tiktok', 'nasa');
} catch (error) {
  if (error instanceof RateLimitError) {
    console.log('Retry in', error.retryAfter, 'seconds');
  } else if (error instanceof APIError) {
    console.log(error.status, error.code, error.message);
  } else {
    throw error;
  }
}
```

## Retries, timeouts and pace

- `409`, `429` and `503` are retried up to `maxRetries` times (default 2), waiting the `Retry-After` the API sends. Those statuses are never charged.
- Network errors and timeouts reject with `APIConnectionError` and are not retried, because the read may have completed on the server.
- The API processes the requests of one account one at a time and allows 60 requests per minute per key. Await each read before the next: `Promise.all` does not finish sooner.

```js
const client = new SocialLens('YOUR_API_KEY', { timeout: 90000, maxRetries: 3 });
```

You can pass your own `fetch` in the options, for example to add a proxy.

## Paging a TikTok follower list

Each page is one credit, so set your own ceiling.

```js
let cursor;
for (let pages = 0; pages < 3; pages += 1) {
  const page = await client.followers('nasa', { cursor });
  for (const user of page.users) {
    console.log(user.username, user.followers);
  }
  if (!page.has_more) break;
  cursor = page.next_cursor;
}
```

## Billing

A delivered answer (HTTP 200) costs 1 credit, and every error costs nothing. For profiles, "does not exist" and "private" are delivered answers. The rules for posts that are not found differ by network and are listed in the [documentation](https://sociallens.dev/docs).

## Links

- API documentation: https://sociallens.dev/docs
- Pricing: https://sociallens.dev/pricing
- Guides: https://sociallens.dev/blog

## License

MIT
