/** Runs a free request to Workers AI, and once more when it fails: now and then it gives an empty answer. */
export const twice = async (request) => {
  try {
    return await request();
  } catch {
    return request();
  }
};
