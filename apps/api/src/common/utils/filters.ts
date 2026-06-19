export function normalizeSearch(search?: string) {
  const value = search?.trim();
  return value ? value : undefined;
}
