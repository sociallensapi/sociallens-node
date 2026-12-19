'use strict';

/* Client for the SocialLens API. Reference: https://sociallens.dev/docs */

const VERSION = '0.3.0';
const DEFAULT_BASE_URL = 'https://api.sociallens.dev';

/** Values accepted by the `platform` parameter on /v1/profile. The 8 newest networks (telegram onward) support the profile endpoint only. */
const PLATFORMS = Object.freeze(['tiktok', 'instagram', 'youtube', 'facebook', 'x', 'reddit', 'linkedin', 'threads', 'pinterest', 'telegram', 'bluesky', 'truthsocial', 'cosmos', 'soundcloud', 'kwai', 'github', 'spotify']);

/** The 9 original networks, which also support the richer post, comment and list endpoints. */
const CORE_PLATFORMS = Object.freeze(['tiktok', 'instagram', 'youtube', 'facebook', 'x', 'reddit', 'linkedin', 'threads', 'pinterest']);

/**
 * Which platforms each method supports. For reference: the client does not block a call,
 * the API answers 501 platform_not_available (never charged) when a platform is not offered.
 */
const COVERAGE = Object.freeze({
  profile: PLATFORMS,
  profiles: Object.freeze(['tiktok', 'instagram', 'youtube', 'x', 'facebook', 'threads', 'pinterest']),
  post: Object.freeze(['tiktok', 'instagram', 'youtube', 'facebook', 'x', 'reddit', 'threads', 'pinterest']),
  profilePosts: CORE_PLATFORMS,
  postComments: Object.freeze(['tiktok', 'instagram', 'youtube', 'facebook', 'reddit']),
  followers: Object.freeze(['tiktok']),
  following: Object.freeze(['tiktok']),
  search: Object.freeze(['tiktok', 'instagram', 'threads', 'youtube', 'x', 'reddit']),
  postTranscript: Object.freeze(['youtube', 'tiktok', 'instagram', 'x', 'reddit', 'facebook', 'rumble']),
  demographics: Object.freeze(['tiktok']),
  emails: Object.freeze(['instagram', 'tiktok', 'youtube', 'x', 'facebook']),
  adsSearch: Object.freeze(['facebook', 'linkedin', 'tiktok', 'google']),
});

/** Values accepted by `cacheMaxAge`. */
const CACHE_MAX_AGE = Object.freeze(['1d', '3d', '7d', '14d', '30d']);

/** Statuses that are safe to retry: the read was not delivered and nothing was charged. */
const RETRYABLE_STATUSES = Object.freeze([409, 429, 503]);
const DEFAULT_RETRY_DELAY_MS = { 409: 2000, 429: 5000, 503: 30000 };

class SocialLensError extends Error {
  constructor(message) {
    super(message);
    this.name = this.constructor.name;
  }
}

/** The request got no HTTP answer: network error or timeout. Never retried by the client. */
class APIConnectionError extends SocialLensError {
  constructor(message, cause) {
    super(message);
    if (cause !== undefined) this.cause = cause;
  }
}

/** The API answered with an error status. Error statuses are never charged. */
class APIError extends SocialLensError {
  constructor(message, details = {}) {
    super(message);
    this.status = details.status;
    this.code = details.code ?? null;
    this.body = details.body ?? {};
    this.retryAfter = details.retryAfter ?? null; // seconds
  }
}

class BadRequestError extends APIError {} // 400 bad_request
class AuthenticationError extends APIError {} // 401 invalid_token
class InsufficientCreditsError extends APIError {} // 402 no_credits, free_tier_exhausted
class PermissionDeniedError extends APIError {} // 403 email_not_verified
class AccountBusyError extends APIError {} // 409 account_busy
class RateLimitError extends APIError {} // 429 rate_limited
class NotAvailableError extends APIError {} // 501 platform_not_available
class SourceUnavailableError extends APIError {} // 503 source_unavailable

const STATUS_TO_ERROR = {
  400: BadRequestError,
  401: AuthenticationError,
  402: InsufficientCreditsError,
  403: PermissionDeniedError,
  409: AccountBusyError,
  429: RateLimitError,
  501: NotAvailableError,
  503: SourceUnavailableError,
};

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class SocialLens {
  /**
   * @param {string} [apiKey] Your key (sk_live_...). Falls back to the SOCIALLENS_API_KEY environment variable.
   * @param {object} [options]
   * @param {string} [options.baseUrl] API origin. Change it only for testing.
   * @param {number} [options.timeout] Milliseconds to wait for one HTTP answer. Default 60000.
   * @param {number} [options.maxRetries] Retries for 409, 429 and 503, which are never charged. Default 2.
   * @param {number} [options.maxRetryDelay] Upper bound, in milliseconds, for one wait between retries. Default 60000.
   * @param {Function} [options.fetch] A fetch implementation. Defaults to the global fetch (Node 18 or newer).
   */
  constructor(apiKey, options = {}) {
    const env = typeof process !== 'undefined' && process.env ? process.env : {};
    const key = apiKey || env.SOCIALLENS_API_KEY || env.SOCIALLENS_KEY;
    if (!key) {
      throw new Error('No API key. Pass it to new SocialLens(key) or set SOCIALLENS_API_KEY. Get a free key at https://sociallens.dev/register');
    }
    this.baseUrl = String(options.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.timeout = options.timeout ?? 60000;
    this.maxRetries = Math.max(0, Math.trunc(options.maxRetries ?? 2));
    this.maxRetryDelay = options.maxRetryDelay ?? 60000;

    const fetchImpl = options.fetch || globalThis.fetch;
    if (typeof fetchImpl !== 'function') {
      throw new Error('No fetch available. Use Node 18 or newer, or pass options.fetch.');
    }
    // Not enumerable, so the key does not show up in console.log(client) or JSON.stringify(client).
    Object.defineProperty(this, '_fetch', { value: fetchImpl });
    Object.defineProperty(this, '_sleep', { value: options.sleep || defaultSleep });
    Object.defineProperty(this, '_headers', {
      value: {
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
        'User-Agent': `sociallens-node/${VERSION}`,
      },
    });
  }

  /** GET /v1/ping. Checks the key. Free. Resolves to { ok: true, user_id }. */
  ping() {
    return this._request('ping', {});
  }

  /**
   * GET /v1/profile. One public profile. All 17 platforms (the 8 newest are profile only).
   * `type` is for LinkedIn only: 'company' (default) or 'person' when `username` is a name and not a URL.
   */
  profile(platform, username, options = {}) {
    return this._request('profile', {
      platform,
      username,
      type: options.type,
      fresh: options.fresh ? 1 : undefined,
      cache_max_age: options.cacheMaxAge,
    });
  }

  /**
   * POST /v1/profiles. Read up to 25 public profiles in one call.
   * One platform per call: tiktok, instagram, youtube, x, facebook, threads, pinterest.
   * `usernames` is an array of handles, or a single string separated by commas, spaces,
   * semicolons or newlines; duplicates are removed and the list is capped at 25 by the API.
   * Charged one credit per profile returned; not-found handles and source errors are free.
   * If the balance runs out partway through, the call stops and `stopped_reason` is set;
   * the body is still HTTP 200, so read `stopped_reason` rather than catching an error here.
   * Resolves to the batch body: platform, requested, results[], summary, credits,
   * stopped_reason and fetched_at. Each result item has status 'ok', 'not_found' or 'error';
   * an 'ok' item carries the full profile fields.
   */
  profiles(platform, usernames, options = {}) {
    const body = { platform, usernames };
    if (options.fresh) body.fresh = 1;
    if (options.cacheMaxAge !== undefined && options.cacheMaxAge !== null) body.cache_max_age = options.cacheMaxAge;
    return this._request('profiles', {}, { method: 'POST', body });
  }

  /** GET /v1/post. One public post or video by URL. All platforms except LinkedIn. */
  post(platform, url, options = {}) {
    return this._request('post', {
      platform,
      url,
      fresh: options.fresh ? 1 : undefined,
      cache_max_age: options.cacheMaxAge,
    });
  }

  /** GET /v1/profile-posts. One page of the recent posts of a profile. `limit`: 1 to 50, default 10. */
  profilePosts(platform, username, options = {}) {
    return this._request('profile-posts', {
      platform,
      username,
      limit: options.limit,
      fresh: options.fresh ? 1 : undefined,
      cache_max_age: options.cacheMaxAge,
    });
  }

  /**
   * GET /v1/post-comments. One page of the comments of a post.
   * TikTok, Instagram, YouTube, Facebook and Reddit. `limit`: 1 to 100, default 20.
   */
  postComments(platform, url, options = {}) {
    return this._request('post-comments', {
      platform,
      url,
      limit: options.limit,
      fresh: options.fresh ? 1 : undefined,
      cache_max_age: options.cacheMaxAge,
    });
  }

  /** GET /v1/followers. One page of the follower list. TikTok only. Pass `next_cursor` back as `cursor`. */
  followers(username, options = {}) {
    return this._request('followers', {
      platform: options.platform || 'tiktok',
      username,
      cursor: options.cursor,
      cache_max_age: options.cacheMaxAge,
    });
  }

  /** GET /v1/following. One page of the accounts a profile follows. TikTok only. */
  following(username, options = {}) {
    return this._request('following', {
      platform: options.platform || 'tiktok',
      username,
      cursor: options.cursor,
      cache_max_age: options.cacheMaxAge,
    });
  }

  /**
   * GET /v1/search. Find profiles or content by keyword, one page per credit.
   * `type: 'users'` finds profiles (TikTok, Instagram, Threads); `type: 'videos'` finds content (TikTok).
   */
  search(platform, query, options = {}) {
    return this._request('search', {
      platform,
      query,
      type: options.type || 'users',
      cursor: options.cursor,
    });
  }

  /**
   * GET /v1/post-transcript. A video's transcript as text and timed segments.
   * YouTube, TikTok, Instagram, X, Reddit, Facebook and Rumble.
   */
  postTranscript(platform, url, options = {}) {
    return this._request('post-transcript', {
      platform,
      url,
      fresh: options.fresh ? 1 : undefined,
      cache_max_age: options.cacheMaxAge,
    });
  }

  /** GET /v1/demographics. A profile's audience by country. TikTok only. */
  demographics(platform, username, options = {}) {
    return this._request('demographics', {
      platform,
      username,
      fresh: options.fresh ? 1 : undefined,
      cache_max_age: options.cacheMaxAge,
    });
  }

  /**
   * GET /v1/emails. Public contact emails of a creator. Costs 2 credits.
   * Instagram, TikTok, YouTube, X and Facebook.
   */
  emails(platform, username, options = {}) {
    return this._request('emails', {
      platform,
      username,
      fresh: options.fresh ? 1 : undefined,
      cache_max_age: options.cacheMaxAge,
    });
  }

  /**
   * GET /v1/ads-search. Public ads for a search term, one page per credit.
   * Facebook, LinkedIn and TikTok return individual ads; Google returns advertisers.
   * `country` (a two letter code, Facebook only) defaults to US.
   */
  adsSearch(platform, query, options = {}) {
    return this._request('ads-search', {
      platform,
      query,
      country: options.country,
      cursor: options.cursor,
    });
  }

  async _request(path, params, options = {}) {
    const method = options.method || 'GET';
    const url = new URL(`${this.baseUrl}/v1/${path}`);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }

    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      let response;
      let text;
      try {
        const init = { method, headers: this._headers, signal: controller.signal };
        if (method === 'POST') {
          init.headers = { ...this._headers, 'Content-Type': 'application/json' };
          init.body = JSON.stringify(options.body ?? {});
        }
        response = await this._fetch(url.toString(), init);
        text = await response.text();
      } catch (cause) {
        const reason = controller.signal.aborted ? `timed out after ${this.timeout} ms` : String((cause && cause.message) || cause);
        throw new APIConnectionError(`Could not reach ${url.origin}${url.pathname}: ${reason}`, cause);
      } finally {
        clearTimeout(timer);
      }

      let body = null;
      try {
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed;
      } catch (_) {
        body = null;
      }

      const status = response.status;
      if (status === 200) {
        if (body === null) throw new APIError('The API answered 200 with a body that is not JSON.', { status });
        return body;
      }

      const error = buildError(response, body || {});
      if (RETRYABLE_STATUSES.includes(status) && attempt < this.maxRetries) {
        attempt += 1;
        const delay = error.retryAfter !== null ? error.retryAfter * 1000 : DEFAULT_RETRY_DELAY_MS[status];
        await this._sleep(Math.min(delay, this.maxRetryDelay));
        continue;
      }
      throw error;
    }
  }
}

function buildError(response, body) {
  const status = response.status;
  const code = typeof body.error === 'string' ? body.error : null;
  const message = typeof body.message === 'string' ? body.message : `HTTP ${status}`;
  let retryAfter = null;
  const header = response.headers && typeof response.headers.get === 'function' ? response.headers.get('retry-after') : null;
  for (const raw of [header, body.retry_after]) {
    const seconds = raw === null || raw === undefined || raw === '' ? NaN : Number(raw);
    if (Number.isFinite(seconds)) {
      retryAfter = seconds;
      break;
    }
  }
  const ErrorClass = STATUS_TO_ERROR[status] || APIError;
  return new ErrorClass(message, { status, code, body, retryAfter });
}

module.exports = {
  SocialLens,
  VERSION,
  DEFAULT_BASE_URL,
  PLATFORMS,
  CORE_PLATFORMS,
  COVERAGE,
  CACHE_MAX_AGE,
  SocialLensError,
  APIConnectionError,
  APIError,
  BadRequestError,
  AuthenticationError,
  InsufficientCreditsError,
  PermissionDeniedError,
  AccountBusyError,
  RateLimitError,
  NotAvailableError,
  SourceUnavailableError,
};
module.exports.default = SocialLens;
