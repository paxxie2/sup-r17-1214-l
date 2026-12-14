export const add = (a, b) => a + b;

export const roundCents = (cents) => {
  const magnitude = BigInt(Math.abs(cents));
  const units = Number((magnitude + 50n) / 100n);
  if (units === 0) return 0;
  return cents < 0 ? -units : units;
};
