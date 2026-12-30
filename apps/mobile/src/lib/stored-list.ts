const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

/**
 * The list a stored value holds, or an empty one when nothing is stored or it
 * is not a list. The entries are unchecked: what each may be is the caller's.
 * @param {string | null} stored - What the device returned for a key.
 */
export const parseStoredList = (stored: string | null): readonly unknown[] => {
  const value = stored === null ? undefined : parseJson(stored);
  return Array.isArray(value) ? (value as unknown[]) : [];
};
