type PlainObject = Record<string, unknown>;

const isPlainObject = (value: unknown): value is PlainObject =>
  typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;

/** Deep merge of plain objects; arrays and primitives from `overrides` replace the base value. */
export function mergeConfiguration<Configuration>(base: Partial<Configuration>, overrides: Partial<Configuration>): Partial<Configuration> {
  const merged: PlainObject = { ...(base as PlainObject) };
  for (const [key, overrideValue] of Object.entries(overrides as PlainObject)) {
    const baseValue = merged[key];
    merged[key] = isPlainObject(baseValue) && isPlainObject(overrideValue) ? mergeConfiguration(baseValue, overrideValue) : overrideValue;
  }
  return merged as Partial<Configuration>;
}
