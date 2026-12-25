/** Numbers from -1 to 1 kept as whole bytes: a quarter of the size, and the order of the results stays practically the same. */
const SCALE = 127;

const normalized = (vector) => {
  const length = Math.hypot(...vector);
  return vector.map((value) => value / length);
};

export const packVectors = (vectors) => new Uint8Array(Int8Array.from(vectors.flatMap((vector) => normalized(vector).map((value) => Math.round(value * SCALE)))).buffer);

/** Returns a function that says how close in meaning each stored passage is to a question, from -1 to 1. */
export const scoreByMeaning = (packed, dimensions) => {
  const stored = new Int8Array(packed.buffer, packed.byteOffset, packed.byteLength);
  return (vector) => {
    if (vector.length !== dimensions) throw new Error(`a vector of ${vector.length} numbers instead of ${dimensions}`);
    const asked = normalized(vector);
    return Array.from({ length: stored.length / dimensions }, (_, passage) =>
      asked.reduce((sum, value, place) => sum + value * stored[passage * dimensions + place], 0) / SCALE);
  };
};
