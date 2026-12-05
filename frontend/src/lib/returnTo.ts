/** Only same-site absolute paths are accepted as a return target (no open redirect). */
export function safeReturnTo(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/mine'
}

/** Keeps the return target when moving between the login and signup pages. */
export function withReturnTo(path: string, returnTo: string | null): string {
  return returnTo ? `${path}?returnTo=${encodeURIComponent(returnTo)}` : path
}

/** The login page URL that brings the user back to `pathname + search` afterwards. */
export function loginUrl(pathname: string, search = ''): string {
  return withReturnTo('/login', pathname + search)
}
