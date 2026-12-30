import { prefectures, type PostalCode, type Prefecture } from "@zipnami/shared";
import { parseStoredList } from "./stored-list";

export type PrefectureCode = Prefecture["code"];

/**
 * The key the collection is stored under, as one JSON array of prefecture
 * codes. The suffix is the format's version, as with the history's key.
 */
export const COLLECTION_STORAGE_KEY = "zipnami.prefecture-collection.v1";

/**
 * The collection with every prefecture the results have an address in
 * (Issue #191). When nothing is new it is the same array, so React neither
 * redraws nor stores it again.
 * @param {readonly PrefectureCode[]} collected - The prefectures so far.
 * @param {readonly PostalCode[]} results - Results to count.
 */
export const collect = (
  collected: readonly PrefectureCode[],
  results: readonly PostalCode[],
): readonly PrefectureCode[] => {
  const names = new Set(
    results.flatMap(({ addresses }) =>
      addresses.map(({ prefecture }) => prefecture),
    ),
  );
  const added = prefectures
    .filter(({ code, name }) => names.has(name) && !collected.includes(code))
    .map(({ code }) => code);
  return added.length === 0 ? collected : [...collected, ...added];
};

/**
 * The collection a stored value holds: each known prefecture once, whatever
 * else is there left out.
 * @param {string | null} stored - What the device returned for the key.
 */
export const parseStoredCollection = (
  stored: string | null,
): readonly PrefectureCode[] => {
  const entries = new Set(parseStoredList(stored));
  return prefectures
    .map(({ code }) => code)
    .filter((code) => entries.has(code));
};
