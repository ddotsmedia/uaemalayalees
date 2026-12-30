// Usernames are stored with a leading "@" (e.g. "@asha_1234"). Next.js does not route path segments that start
// with "@", so profile URLs drop it and the page adds it back when it looks the profile up.
export function profilePath(username: string): string {
  return `/profile/${username.replace(/^@/, '')}`;
}

export function usernameFromParam(param: string): string {
  return `@${param.replace(/^@/, '')}`;
}
