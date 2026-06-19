export function parsePagination(query: { page?: string | number; limit?: string | number }) {
  const page = Math.max(1, Number(query.page ?? 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit ?? 10)));

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
}

export function buildMeta(total: number, page: number, limit: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit))
  };
}
