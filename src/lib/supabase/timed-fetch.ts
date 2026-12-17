/** A database call that does not answer is abandoned, so the visitor sees an error message instead of a page that never loads. */
export const timedFetch = (milliseconds: number): typeof fetch => (input, init) => {
  const limit = AbortSignal.timeout(milliseconds);
  return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit });
};

export const readLimit = 10_000;
export const writeLimit = 20_000; // includes photograph uploads and login emails
