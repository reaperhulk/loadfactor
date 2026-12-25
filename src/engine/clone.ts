// A deep copy of plain JSON data. The state is nothing else (rule 4), and
// skipping what structuredClone must allow for (maps, dates, cycles, shared
// references) copies it several times faster, twice in every quarter.
export function clonePlain<T>(value: T): T {
  if (typeof value !== 'object' || value === null) return value
  if (Array.isArray(value)) {
    const out = new Array<unknown>(value.length)
    for (let i = 0; i < value.length; i++) out[i] = clonePlain(value[i] as unknown)
    return out as T
  }
  const out: Record<string, unknown> = {}
  for (const key in value) out[key] = clonePlain(value[key] as unknown)
  return out as T
}
