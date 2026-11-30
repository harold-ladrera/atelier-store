/**
 * Whether a database error (or anything in its `cause` chain, where Drizzle
 * wraps driver errors) violated the named constraint: a CHECK, UNIQUE or
 * FOREIGN KEY, e.g. "products_slug_unique".
 */
export function isConstraintError(error: unknown, constraint: string): boolean {
  for (let e: unknown = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { constraint?: unknown }).constraint === constraint) return true;
  }
  return false;
}
