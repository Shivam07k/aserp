import type { RequestPrincipal, RightPolicyResolver } from './types.js';

export function filterFields<T extends Record<string, unknown>>(
  principal: RequestPrincipal,
  resource: string,
  rows: readonly T[],
  policies: RightPolicyResolver
): Array<Partial<T>> {
  const allowed = policies.allowedFields(principal, resource);
  if (allowed.has('*')) return [...rows];
  return rows.map((row) => {
    const filtered: Partial<T> = {};
    for (const field of allowed) {
      if (field in row) filtered[field as keyof T] = row[field as keyof T];
    }
    return filtered;
  });
}
