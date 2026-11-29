// Deterministic largest-remainder allocation with exact integer products.
export function apportion(total, weights) {
  if (!Number.isSafeInteger(total) || total < 0 || !weights.length ||
      weights.some((weight) => !Number.isSafeInteger(weight) || weight < 0)) {
    throw new RangeError("Expected a nonnegative total and integer weights.");
  }
  const denominator = weights.reduce((sum, weight) => sum + BigInt(weight), 0n);
  if (denominator === 0n) throw new RangeError("Weights must have a positive total.");
  const products = weights.map((weight) => BigInt(total) * BigInt(weight));
  const sizes = products.map((product) => Number(product / denominator));
  const order = products.map((product, index) => ({ index, remainder: product % denominator }))
    .sort((a, b) => a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1);
  const remaining = total - sizes.reduce((sum, size) => sum + size, 0);
  for (const { index } of order.slice(0, remaining)) sizes[index]++;
  return sizes;
}
