import { postalCodeSchema, type PostalCode } from "@zipnami/shared";
import { afterEach, describe, expect, test, vi } from "vitest";
import { selectRandomPostalCode } from "./random-postal-code-service.ts";

const postalCode = (code: string): PostalCode => ({
  postalCode: code,
  addresses: [{ prefecture: "東京都", city: "千代田区", town: "千代田" }],
});

/*
 * Unit-level coverage of the service api-design.md section 5 names
 * `RandomPostalCodeService`: it selects over the repository's collection and
 * classifies the collection's usability, one layer below the HTTP status
 * codes a controller later maps these outcomes to.
 */
describe("selectRandomPostalCode", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("selects the postal code at the uniformly random index the repository's collection holds", async () => {
    const first = postalCode("1000001");
    const second = postalCode("1000005");
    // Forces pickRandomIndex(2) to choose index 1, so a correct selection
    // returns `second` and an implementation that ignored the index (for
    // example always returning the first entry) is caught.
    vi.spyOn(Math, "random").mockReturnValue(0.9);

    const result = await selectRandomPostalCode({
      listPostalCodes: () => Promise.resolve([first, second]),
    });

    expect(result).toEqual({ outcome: "ok", postalCode: second });
  });

  test("reports dataUnavailable when the repository's collection is empty", async () => {
    const result = await selectRandomPostalCode({
      listPostalCodes: () => Promise.resolve([]),
    });

    expect(result).toEqual({ outcome: "dataUnavailable" });
  });

  test("reports dataUnavailable when an entry in the repository's collection fails the shared postal code contract", async () => {
    const corrupt = [
      { postalCode: "not-a-postal-code", addresses: [] },
      postalCode("1000001"),
    ] as unknown as readonly PostalCode[];

    const result = await selectRandomPostalCode({
      listPostalCodes: () => Promise.resolve(corrupt),
    });

    expect(result).toEqual({ outcome: "dataUnavailable" });
  });

  test("reports internalError, rather than throwing, when the repository rejects", async () => {
    const result = await selectRandomPostalCode({
      listPostalCodes: () =>
        Promise.reject(new Error("the data layer let this escape")),
    });

    expect(result).toEqual({ outcome: "internalError" });
  });

  // The whole collection was re-validated with Zod on every request. At
  // production dataset sizes
  // (Issue #34) that is tens of milliseconds of duplicate CPU per request,
  // over work `GeneratedDatasetRepository` already did once at module
  // evaluation. The fix memoizes the verdict per collection reference rather
  // than dropping entry-level validation, which the "fails the shared postal
  // code contract" test above still requires.
  test("does not re-run per-entry validation for a collection reference it has already validated", async () => {
    const postalCodes = [postalCode("1000001")];
    const parseSpy = vi.spyOn(postalCodeSchema, "safeParse");

    await selectRandomPostalCode({
      listPostalCodes: () => Promise.resolve(postalCodes),
    });
    const callsAfterFirstRequest = parseSpy.mock.calls.length;

    // Sanity: the first request must have actually validated the entry: a
    // memoization bug that skipped validation entirely would also leave this
    // count unchanged and should not be mistaken for a passing test.
    expect(callsAfterFirstRequest).toBeGreaterThan(0);

    await selectRandomPostalCode({
      listPostalCodes: () => Promise.resolve(postalCodes),
    });

    expect(parseSpy.mock.calls.length).toBe(callsAfterFirstRequest);
  });

  // The memo above still validates once per isolate, on the first request.
  // With the full dataset (Issue #88) that one pass is about 80 ms, eight
  // times the Free plan's per-request CPU limit, and it repeats what the
  // repository did at module evaluation.
  test("skips per-entry validation for a repository that declares its entries already validated", async () => {
    const postalCodes = [postalCode("1000001")];
    const parseSpy = vi.spyOn(postalCodeSchema, "safeParse");

    const result = await selectRandomPostalCode({
      listPostalCodes: () => Promise.resolve(postalCodes),
      entriesValidated: true,
    });

    expect(result).toEqual({ outcome: "ok", postalCode: postalCodes[0] });
    expect(parseSpy).not.toHaveBeenCalled();
  });

  test("still reports dataUnavailable for an empty collection from a repository that declares its entries validated", async () => {
    const result = await selectRandomPostalCode({
      listPostalCodes: () => Promise.resolve([]),
      entriesValidated: true,
    });

    expect(result).toEqual({ outcome: "dataUnavailable" });
  });

  // `postalCodes[index]` is typed as non-optional without
  // `noUncheckedIndexedAccess`, so nothing
  // stops a future edit from returning `{ outcome: "ok", postalCode:
  // undefined }`. A sparse array reproduces this today without any code
  // change: `Array.prototype.every` skips holes, so `isUsableCollection`
  // reports a collection with a hole as usable, while indexing into the hole
  // yields `undefined`.
  test("reports internalError rather than a malformed ok result when the selected index lands on a hole in the collection", async () => {
    const sparse: PostalCode[] = [postalCode("1000001")];
    sparse.length = 2; // Index 1 is a genuine hole, not an explicit undefined.
    // Forces pickRandomIndex(2) to choose index 1, the hole.
    vi.spyOn(Math, "random").mockReturnValue(0.9);

    const result = await selectRandomPostalCode({
      listPostalCodes: () => Promise.resolve(sparse),
    });

    expect(result).toEqual({ outcome: "internalError" });
  });

  describe("limited to an area", () => {
    const inPrefectures = (
      code: string,
      ...names: [string, ...string[]]
    ): PostalCode => {
      const [first, ...rest] = names.map((prefecture) => ({
        prefecture,
        city: "市",
        town: "町",
      }));
      if (first === undefined) throw new Error("no address");
      return { postalCode: code, addresses: [first, ...rest] };
    };
    const osaka = inPrefectures("5300001", "大阪府");
    const tokyo = inPrefectures("1000001", "東京都");
    const saitamaAndTokyo = inPrefectures("3500000", "埼玉県", "東京都");

    const selectFrom = (
      postalCodes: readonly PostalCode[],
      area: "13" | "kanto" | "47",
    ) =>
      selectRandomPostalCode(
        { listPostalCodes: () => Promise.resolve(postalCodes) },
        area,
      );

    test("draws again until it lands on a postal code of the area", async () => {
      vi.spyOn(Math, "random")
        .mockReturnValueOnce(0) // Osaka
        .mockReturnValueOnce(0.4) // Osaka again
        .mockReturnValueOnce(0.9); // Tokyo

      const result = await selectFrom([osaka, osaka, tokyo], "13");

      expect(result).toEqual({ outcome: "ok", postalCode: tokyo });
    });

    test("counts a postal code that has any one address in the area, and returns all of them", async () => {
      const result = await selectFrom([osaka, saitamaAndTokyo], "13");

      expect(result).toEqual({ outcome: "ok", postalCode: saitamaAndTokyo });
    });

    // A generator stuck on one index never lands on the area by drawing
    // again, which stands for the vanishingly rare run of misses. The request
    // still has to end, with a uniform pick among the area's postal codes.
    test.each([
      [0, tokyo],
      [0.9, saitamaAndTokyo],
    ])(
      "still ends, picking among the area's postal codes, when every draw misses (random %d)",
      async (random, expected) => {
        vi.spyOn(Math, "random").mockReturnValue(random);

        const result = await selectFrom(
          [osaka, tokyo, saitamaAndTokyo, osaka],
          "13",
        );

        expect(result).toEqual({ outcome: "ok", postalCode: expected });
      },
    );

    // Picking a prefecture of the region first would make the one Tokyo code
    // come up every other time instead of once in four.
    test("weighs a region's postal codes alike, however few its prefecture has", async () => {
      const saitama = ["3500001", "3500002", "3500003"].map((code) =>
        inPrefectures(code, "埼玉県"),
      );
      const collection = [tokyo, ...saitama, osaka, osaka];

      const results = await Promise.all(
        Array.from({ length: 1500 }, () => selectFrom(collection, "kanto")),
      );
      const tokyoDraws = results.filter(
        (result) => result.outcome === "ok" && result.postalCode === tokyo,
      ).length;

      // 375 expected with a standard deviation of about 17; 750 if weighted
      // by prefecture.
      expect(tokyoDraws).toBeGreaterThan(250);
      expect(tokyoDraws).toBeLessThan(500);
    });

    test("reports dataUnavailable when no postal code belongs to the area", async () => {
      const result = await selectFrom([osaka, tokyo], "47");

      expect(result).toEqual({ outcome: "dataUnavailable" });
    });
  });
});
