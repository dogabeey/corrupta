export function requireId(value, field = "ID") {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(`${field} is required.`);
  return value;
}

export function requireFinite(value, field = "Value") {
  if (!Number.isFinite(value)) throw new RangeError(`${field} must be finite.`);
  return value;
}

export function requireCount(value, field = "Count") {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`${field} must be a nonnegative safe integer.`);
  return value;
}
