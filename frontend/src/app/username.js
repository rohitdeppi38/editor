export function normalizeUsername(value) {
  return value?.trim() ?? '';
}

export function usernameFromSearch(search) {
  return normalizeUsername(new URLSearchParams(search).get('username'));
}
