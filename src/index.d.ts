/* Types for the SocialLens API. Field reference: https://sociallens.dev/docs */

export type Platform =
  | 'tiktok' | 'instagram' | 'youtube' | 'facebook' | 'x'
  | 'reddit' | 'linkedin' | 'threads' | 'pinterest'
  | 'telegram' | 'bluesky' | 'truthsocial' | 'cosmos'
  | 'soundcloud' | 'kwai' | 'github' | 'spotify';

/** Networks /v1/search covers. */
export type SearchPlatform = 'tiktok' | 'instagram' | 'threads' | 'youtube' | 'x' | 'reddit';
/** Networks /v1/post-transcript covers. */
export type TranscriptPlatform = 'youtube' | 'tiktok' | 'instagram' | 'x' | 'reddit' | 'facebook' | 'rumble';
/** Networks /v1/ads-search covers. */
export type AdsPlatform = 'facebook' | 'linkedin' | 'tiktok' | 'google';
/** Networks /v1/profiles (bulk) covers. */
export type BulkPlatform = 'tiktok' | 'instagram' | 'youtube' | 'x' | 'facebook' | 'threads' | 'pinterest';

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
  /** The figure the public page shows. Present only when it differs from followers (for example TikTok); omitted when the two would be equal. */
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

/** /v1/search. One page of matching profiles (type 'users') or posts (type 'videos'). */
export interface SearchResults {
  query: string;
  platform: Platform;
  type: 'users' | 'videos';
  count: number;
  results: Array<Record<string, unknown>>;
  cursor?: string | null;
  has_more?: boolean;
  [field: string]: unknown;
}

export interface TranscriptSegment {
  text: string;
  start_ms: number;
  end_ms: number;
  start_text?: string;
  [field: string]: unknown;
}

/** /v1/post-transcript. `text` is null when the video has no captions; `exists` stays true. */
export interface Transcript extends Envelope {
  url?: string;
  language?: string | null;
  text?: string | null;
  segments?: TranscriptSegment[];
  segment_count?: number;
  note?: string;
  [field: string]: unknown;
}

export interface LocationShare {
  country: string;
  country_code: string;
  count: number;
  percentage: number;
}

/** /v1/demographics. A profile's audience by country. TikTok only. */
export interface Demographics extends Envelope {
  username?: string;
  locations?: LocationShare[];
  location_count?: number;
  note?: string;
  [field: string]: unknown;
}

export interface CreatorEmail {
  email: string;
  sources?: string[];
}

/** /v1/emails. Public contact data of a creator. Costs 2 credits. */
export interface Emails extends Envelope {
  username?: string;
  url?: string;
  emails?: CreatorEmail[];
  email_count?: number;
  websites?: string[];
  linked_profiles?: string[];
  partial?: boolean;
  note?: string;
  [field: string]: unknown;
}

/** /v1/ads-search. One page of public ads, or advertisers on Google. */
export interface AdsSearchResults {
  query: string;
  platform: Platform;
  count: number;
  total_estimate?: number;
  results: Array<Record<string, unknown>>;
  cursor?: string | null;
  has_more?: boolean;
  [field: string]: unknown;
}

export interface SearchOptions {
  /** 'users' (default) finds profiles; 'videos' finds content (TikTok, YouTube, X, Reddit). */
  type?: 'users' | 'videos';
  cursor?: string;
}

export interface AdsSearchOptions {
  /** Two letter country code, Facebook only. Defaults to US. */
  country?: string;
  cursor?: string;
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

/** One entry of a bulk read. `status` is 'ok', 'not_found' or 'error'. An 'ok' item also carries the full profile fields (nickname, followers, is_exact, following, bio, avatar, and so on), identical to a single profile() read. */
export interface BulkProfileItem {
  status: 'ok' | 'not_found' | 'error';
  exists?: boolean;
  username?: string;
  platform?: Platform;
  /** Present only when status is 'error', for example 'source_unavailable'. */
  error?: string;
  [key: string]: unknown;
}

/** Result of profiles(): a batch of reads for one platform. */
export interface BulkProfiles {
  platform: Platform;
  /** How many valid, de-duplicated handles were processed (at most 25). */
  requested: number;
  results: BulkProfileItem[];
  summary: { read: number; not_found: number; errors: number; charged: number };
  credits: { charged: number; balance: number; free_reads_total: number; free_reads_left: number };
  /** null when the whole batch ran; otherwise why it stopped early, for example 'no_credits'. */
  stopped_reason: string | null;
  fetched_at: string;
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
  /** GET /v1/profile. All 17 platforms (the 8 newest are profile only). */
  profile(platform: Platform, username: string, options?: ProfileOptions): Promise<Profile | LinkedInCompany | Subreddit>;
  /** POST /v1/profiles. Read up to 25 public profiles in one call. TikTok, Instagram, YouTube, X, Facebook, Threads, Pinterest. Charged per profile returned; not-found and errors are free. */
  profiles(platform: BulkPlatform, usernames: string[] | string, options?: ReadOptions): Promise<BulkProfiles>;
  /** GET /v1/post. All platforms except LinkedIn. */
  post(platform: Platform, url: string, options?: ReadOptions): Promise<Post>;
  /** GET /v1/profile-posts. The 9 core networks. limit: 1 to 50, default 10. */
  profilePosts(platform: Platform, username: string, options?: PageOptions): Promise<ProfilePosts>;
  /** GET /v1/post-comments. TikTok, Instagram, YouTube, Facebook, Reddit. limit: 1 to 100, default 20. */
  postComments(platform: Platform, url: string, options?: PageOptions): Promise<PostComments>;
  /** GET /v1/followers. TikTok only. */
  followers(username: string, options?: FollowOptions): Promise<FollowList>;
  /** GET /v1/following. TikTok only. */
  following(username: string, options?: FollowOptions): Promise<FollowList>;
  /** GET /v1/search. Find profiles or content by keyword. type=users: TikTok, Instagram, Threads. type=videos: TikTok, YouTube, X, Reddit. */
  search(platform: SearchPlatform, query: string, options?: SearchOptions): Promise<SearchResults>;
  /** GET /v1/post-transcript. YouTube, TikTok, Instagram, X, Reddit, Facebook, Rumble. */
  postTranscript(platform: TranscriptPlatform, url: string, options?: ReadOptions): Promise<Transcript>;
  /** GET /v1/demographics. A profile's audience by country. TikTok only. */
  demographics(platform: Platform, username: string, options?: ReadOptions): Promise<Demographics>;
  /** GET /v1/emails. Public contact emails of a creator. Costs 2 credits. */
  emails(platform: Platform, username: string, options?: ReadOptions): Promise<Emails>;
  /** GET /v1/ads-search. Facebook, LinkedIn, TikTok (ads) and Google (advertisers). */
  adsSearch(platform: AdsPlatform, query: string, options?: AdsSearchOptions): Promise<AdsSearchResults>;
}

export default SocialLens;

export const VERSION: string;
export const DEFAULT_BASE_URL: string;
export const PLATFORMS: readonly Platform[];
export const CORE_PLATFORMS: readonly Platform[];
export const CACHE_MAX_AGE: readonly CacheMaxAge[];
export const COVERAGE: Readonly<Record<'profile' | 'post' | 'profilePosts' | 'postComments' | 'followers' | 'following' | 'search' | 'postTranscript' | 'demographics' | 'emails' | 'adsSearch', readonly string[]>>;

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
