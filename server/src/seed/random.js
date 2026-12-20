export function createRandomGenerator(seed) {
  let state = seed >>> 0;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;

    let value = state;

    value = Math.imul(value ^ (value >>> 15), value | 1);

    value ^= value +
      Math.imul(value ^ (value >>> 7), value | 61);

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  function integer(minimum, maximum) {
    if (
      !Number.isSafeInteger(minimum) ||
      !Number.isSafeInteger(maximum) ||
      maximum < minimum
    ) {
      throw new RangeError("Invalid random integer range");
    }

    return Math.floor(next() * (maximum - minimum + 1)) + minimum;
  }

  function pick(values) {
    if (!Array.isArray(values) || values.length === 0) {
      throw new RangeError("Cannot select from an empty collection");
    }

    return values[integer(0, values.length - 1)];
  }

  function chance(probability) {
    if (
      !Number.isFinite(probability) ||
      probability < 0 ||
      probability > 1
    ) {
      throw new RangeError("Probability must be between zero and one");
    }

    return next() < probability;
  }

  return Object.freeze({
    next,
    integer,
    pick,
    chance
  });
}
