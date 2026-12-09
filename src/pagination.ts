export interface PagedQuery {
  /** Limit number of articles returned (default is 20) */
  limit: number;
  /** Offset/skip number of articles (default is 0) */
  offset: number;
}

// Arrays come from repeated query keys (`?limit=1&limit=2`); each element is converted.
function toNumber(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(toNumber);
  return Number(value);
}

/**
 * Applies the defaults and number conversion the original applied to query
 * strings. No other validation happens: invalid numbers reach Prisma as NaN.
 */
export function toPagedQuery<T extends Record<string, unknown>>(
  query: T,
): T & PagedQuery {
  const result: Record<string, unknown> = { limit: 20, offset: 0 };
  for (const [key, value] of Object.entries(query)) {
    result[key] = key === 'limit' || key === 'offset' ? toNumber(value) : value;
  }
  return result as T & PagedQuery;
}
