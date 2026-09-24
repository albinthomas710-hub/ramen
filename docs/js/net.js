/**
 * Network helpers shared by every provider. Adapted from Hairfire.
 *
 * Errors thrown from here are always safe to show to users: they never
 * contain keys, request headers or response bodies.
 */

/**
 * An HTTP or network failure with a user-safe message. `status` is the HTTP
 * status (0 for network errors); `retryAfterMs` is set when the server sent a
 * Retry-After header.
 */
export class ProviderError extends Error {
  /**
   * @param {string} message safe, user-facing message (never contains secrets)
   * @param {number} status HTTP status, or 0 when the request never completed
   * @param {number | undefined} [retryAfterMs] server-requested wait, if any
   */
  constructor(message, status, retryAfterMs) {
    super(message);
    this.name = "ProviderError";
    /** @type {number} */
    this.status = status;
    /** @type {number | undefined} */
    this.retryAfterMs = retryAfterMs;
  }
}

/**
 * Milliseconds to wait according to a Retry-After header (seconds or HTTP date).
 * @param {{get(name: string): string | null} | undefined | null} headers
 * @param {() => number} [now]
 * @returns {number | undefined}
 */
export function parseRetryAfter(headers, now = Date.now) {
  const raw = headers && typeof headers.get === "function" ? headers.get("retry-after") : null;
  if (!raw) return undefined;
  const value = raw.trim();
  if (/^\d+$/.test(value)) return Math.min(Number(value) * 1000, 10 * 60 * 1000);
  const when = Date.parse(value);
  if (Number.isNaN(when)) return undefined;
  return Math.max(0, Math.min(when - now(), 10 * 60 * 1000));
}

/**
 * True if the error is the result of an AbortController cancelling a request.
 * @param {unknown} error
 * @returns {boolean}
 */
export function isAbortError(error) {
  return error instanceof Error && error.name === "AbortError";
}

/**
 * Run fetch, turning network failures into a safe ProviderError. Aborts are
 * re-thrown untouched so callers can tell "cancelled" from "failed".
 * @param {typeof fetch} fetchImpl
 * @param {string} url
 * @param {RequestInit} init
 * @param {string} providerName human-readable provider name for messages
 * @returns {Promise<Response>}
 */
export async function safeFetch(fetchImpl, url, init, providerName) {
  if (typeof fetchImpl !== "function") {
    throw new ProviderError("This browser cannot make network requests.", 0);
  }
  try {
    return await fetchImpl(url, init);
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ProviderError(`Could not reach ${providerName}. Check your connection and try again.`, 0);
  }
}

/**
 * Parse a JSON body, turning malformed responses into a safe ProviderError.
 * @param {Response} response
 * @param {string} providerName
 * @returns {Promise<unknown>}
 */
export async function readJson(response, providerName) {
  try {
    return await response.json();
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ProviderError(`${providerName} sent a response we could not read.`, response.status);
  }
}
