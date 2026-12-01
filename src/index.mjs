import sdk from './index.cjs';

export const {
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
} = sdk;

export default sdk.SocialLens;
