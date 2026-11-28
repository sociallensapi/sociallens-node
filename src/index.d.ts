/* Types for the SocialLens API. Field reference: https://sociallens.dev/docs */

export type Platform =
  | 'tiktok' | 'instagram' | 'youtube' | 'facebook' | 'x'
  | 'reddit' | 'linkedin' | 'threads' | 'pinterest';

export type CacheMaxAge = '1d' | '3d' | '7d' | '14d' | '30d';

export interface Credits {
  source: string;
  /** Credits charged by this call. 0 or 1. */
  charged: number;
  balance: number;
}

interface Envelope {
  /** false means the target was not found. It is a result, not an error. */
  exists: boolean;
  platform: Platform;
  /** When the network was read. ISO 8601, UTC. */
  fetched_at: string;
  cached?: boolean;
  source_cached?: boolean;
  credits?: Credits;
}

/** /v1/profile on TikTok, Instagram, YouTube, Facebook, X, Threads, Pinterest and LinkedIn people. */
export interface Profile extends Envelope {
  username: string;
  nickname?: string | null;
  verified?: boolean | null;
  private?: boolean | null;
  /** Exact when is_exact is true. null when a private profile exposes no public count. */
  followers?: number | null;
  followers_rounded?: number | null;
  is_exact?: boolean;
  following?: number | null;
  likes?: number | null;
  videos?: number | null;
  bio?: string | null;
  avatar?: string | null;
  id?: string | null;
  created_at?: string | null;
  external_link?: string | null;
  category?: string | null;
  [field: string]: unknown;
}

/** /v1/profile with platform "linkedin" and a company page. */
export interface LinkedInCompany extends Envelope {
  type: 'company';
  name?: string | null;
  handle?: string | null;
  followers?: number | null;
  employee_count?: number | null;
  industry?: string | null;
  founded?: string | number | null;
  description?: string | null;
  location?: { city?: string | null; state?: string | null; country?: string | null } | null;
  website?: string | null;
  logo?: string | null;
  cover?: string | null;
  id?: string | null;
  note?: string;
  [field: string]: unknown;
}

/** /v1/profile with platform "reddit". Reddit has no follower count. */
export interface Subreddit extends Envelope {
  type: 'subreddit';
  name?: string | null;
  title?: string | null;
  description?: string | null;
  subscribers?: number | null;
  /** Weekly active users. */
  active_users?: number | null;
  weekly_contributions?: number | null;
  created_at?: string | null;
  icon?: string | null;
  nsfw?: boolean | null;
  id?: string | null;
  note?: string;
  [field: string]: unknown;
}

export interface Author {
  username: string | null;
  name: string | null;
  verified: boolean | null;
}

/** /v1/post. A counter the network does not publish is null, never 0. */
export interface Post extends Envelope {
  id?: string;
  url?: string;
  author?: Author;
  /** Post text. The title on YouTube. */
  caption?: string | null;
  /** YouTube only: the video description. */
  description?: string | null;
  published_at?: string | null;
  likes?: number | null;
  views?: number | null;
  comments?: number | null;
  shares?: number | null;
  /** Pinterest only. */
  saves?: number | null;
  is_exact?: boolean;
  /** Instagram: the owner hid the counts, so likes is null. */
  likes_hidden?: boolean;
  [field: string]: unknown;
}

export interface PostSummary {
  id: string;
  url: string;
  caption: string | null;
  published_at: string | null;
  likes: number | null;
  views: number | null;
  comments: number | null;
  shares: number | null;
  likes_hidden?: boolean;
  [field: string]: unknown;
}

/** /v1/profile-posts. One page of recent posts. */
export interface ProfilePosts extends Envelope {
  username?: string;
  private?: boolean | null;
  count?: number;
  has_more?: boolean;
  is_exact?: boolean;
  posts?: PostSummary[];
  [field: string]: unknown;
}

export interface Comment {
  id: string;
  text: string | null;
  author: Author;
  likes: number | null;
  replies: number | null;
  published_at: string | null;
  [field: string]: unknown;
}

/** /v1/post-comments. One page of comments, in the network's default order. */
export interface PostComments extends Envelope {
  url?: string;
  count?: number;
  /** Total comments of the post when the network sends it (TikTok). Otherwise null. */
  total?: number | null;
  has_more?: boolean;
  comments?: Comment[];
  [field: string]: unknown;
}

export interface FollowUser {
  username: string | null;
  nickname: string | null;
  user_id: string | null;
  sec_uid: string | null;
  verified: boolean | null;
  followers: number | null;
  following: number | null;
  posts: number | null;
  region: string | null;
  avatar: string | null;
  signature: string | null;
  [field: string]: unknown;
}

/** /v1/followers and /v1/following. TikTok only. */
export interface FollowList extends Envelope {
  username?: string;
  total?: number | null;
  count?: number;
  has_more?: boolean;
  /** Pass it as `cursor` on the next call. null when there is no next page. */
  next_cursor?: string | null;
  users?: FollowUser[];
  [field: string]: unknown;
}

export interface Ping {
  ok: boolean;
  user_id: number;
}

export interface ClientOptions {
  baseUrl?: string;
  /** Milliseconds to wait for one HTTP answer. Default 60000. */
  timeout?: number;
  /** Retries for 409, 429 and 503, which are never charged. Default 2. */
  maxRetries?: number;
  /** Upper bound, in milliseconds, for one wait between retries. Default 60000. */
  maxRetryDelay?: number;
  fetch?: typeof fetch;
}

export interface ReadOptions {
  /** Skip the short read cache. */
  fresh?: boolean;
  /** Lets the source answer from its own stored copy. */
  cacheMaxAge?: CacheMaxAge;
}

export interface ProfileOptions extends ReadOptions {
  /** LinkedIn only: 'company' (default) or 'person' when the username is a name and not a URL. */
  type?: 'company' | 'person';
}

export interface PageOptions extends ReadOptions {
  limit?: number;
}

export interface FollowOptions {
  platform?: Platform;
  cursor?: string;
  cacheMaxAge?: CacheMaxAge;
}

export class SocialLens {
  constructor(apiKey?: string, options?: ClientOptions);
  readonly baseUrl: string;
  timeout: number;
  maxRetries: number;
  maxRetryDelay: number;
  /** GET /v1/ping. Free. */
  ping(): Promise<Ping>;
  /** GET /v1/profile. All 9 platforms. */
  profile(platform: Platform, username: string, options?: ProfileOptions): Promise<Profile | LinkedInCompany | Subreddit>;
  /** GET /v1/post. All platforms except LinkedIn. */
  post(platform: Platform, url: string, options?: ReadOptions): Promise<Post>;
  /** GET /v1/profile-posts. All 9 platforms. limit: 1 to 50, default 10. */
  profilePosts(platform: Platform, username: string, options?: PageOptions): Promise<ProfilePosts>;
  /** GET /v1/post-comments. TikTok, Instagram, YouTube, Facebook, Reddit. limit: 1 to 100, default 20. */
  postComments(platform: Platform, url: string, options?: PageOptions): Promise<PostComments>;
  /** GET /v1/followers. TikTok only. */
  followers(username: string, options?: FollowOptions): Promise<FollowList>;
  /** GET /v1/following. TikTok only. */
  following(username: string, options?: FollowOptions): Promise<FollowList>;
}

export default SocialLens;

export const VERSION: string;
export const DEFAULT_BASE_URL: string;
export const PLATFORMS: readonly Platform[];
export const CACHE_MAX_AGE: readonly CacheMaxAge[];
export const COVERAGE: Readonly<Record<'profile' | 'post' | 'profilePosts' | 'postComments' | 'followers' | 'following', readonly Platform[]>>;

export class SocialLensError extends Error {}

/** The request got no HTTP answer: network error or timeout. Never retried by the client. */
export class APIConnectionError extends SocialLensError {
  cause?: unknown;
}

/** The API answered with an error status. Error statuses are never charged. */
export class APIError extends SocialLensError {
  status: number;
  /** The "error" field of the body, for example "rate_limited". */
  code: string | null;
  body: Record<string, unknown>;
  /** Seconds to wait before a retry, when the API sent it. */
  retryAfter: number | null;
}

/** 400 bad_request */
export class BadRequestError extends APIError {}
/** 401 invalid_token */
export class AuthenticationError extends APIError {}
/** 402 no_credits, free_tier_exhausted */
export class InsufficientCreditsError extends APIError {}
/** 403 email_not_verified */
export class PermissionDeniedError extends APIError {}
/** 409 account_busy */
export class AccountBusyError extends APIError {}
/** 429 rate_limited */
export class RateLimitError extends APIError {}
/** 501 platform_not_available */
export class NotAvailableError extends APIError {}
/** 503 source_unavailable */
export class SourceUnavailableError extends APIError {}
