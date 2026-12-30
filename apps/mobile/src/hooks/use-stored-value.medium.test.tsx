import { describe, expect, jest, test } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { useStoredValue, type ValueStorage } from "./use-stored-value";

type Words = readonly string[];

/** A promise settled from outside, for a storage that takes its time. */
const deferred = <T,>() => {
  let resolve: (value: T) => void = () => undefined;
  let reject: (reason: Error) => void = () => undefined;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
};

const storageOf = (
  read: () => Promise<Words>,
  write: (value: Words) => Promise<void> = () => Promise.resolve(),
) => ({
  initial: [] as Words,
  read: jest.fn(read),
  write: jest.fn(write),
});

const add =
  (word: string) =>
  (words: Words): Words => [...words, word];

const render = async (storage: ValueStorage<Words>) =>
  (await renderHook(() => useStoredValue(storage))).result;

describe("useStoredValue", () => {
  test("starts from what is stored", async () => {
    const result = await render(storageOf(() => Promise.resolve(["海"])));

    await waitFor(() => {
      expect(result.current.value).toEqual(["海"]);
    });
    expect(result.current.problem).toBeUndefined();
  });

  test("shows a change at once and stores it", async () => {
    const storage = storageOf(() => Promise.resolve(["海"]));
    const result = await render(storage);
    await waitFor(() => {
      expect(result.current.value).toEqual(["海"]);
    });

    await act(() => {
      result.current.update(add("波"));
    });

    expect(result.current.value).toEqual(["海", "波"]);
    expect(storage.write).toHaveBeenLastCalledWith(["海", "波"]);
  });

  test("applies a change made while reading to what turns out to be stored, and writes nothing before", async () => {
    const reading = deferred<Words>();
    const storage = storageOf(() => reading.promise);
    const result = await render(storage);

    await act(() => {
      result.current.update(add("波"));
    });
    expect(result.current.value).toEqual(["波"]);
    expect(storage.write).not.toHaveBeenCalled();

    await act(async () => {
      reading.resolve(["海"]);
      await reading.promise;
    });

    expect(result.current.value).toEqual(["海", "波"]);
    expect(storage.write).toHaveBeenLastCalledWith(["海", "波"]);
  });

  test("keeps changes for the session but never writes when the storage cannot be read", async () => {
    const storage = storageOf(() => Promise.reject(new Error("unavailable")));
    const result = await render(storage);
    await waitFor(() => {
      expect(result.current.problem).toBe("unreadable");
    });

    await act(() => {
      result.current.update(add("波"));
    });

    expect(result.current.value).toEqual(["波"]);
    expect(storage.write).not.toHaveBeenCalled();
  });

  test("reports a write that failed until a later one succeeds", async () => {
    const storage = storageOf(() => Promise.resolve([]));
    const result = await render(storage);
    await waitFor(() => {
      expect(storage.write).toHaveBeenCalled();
    });

    storage.write.mockRejectedValueOnce(new Error("disk full"));
    await act(() => {
      result.current.update(add("海"));
    });
    await waitFor(() => {
      expect(result.current.problem).toBe("unsaved");
    });
    expect(result.current.value).toEqual(["海"]);

    await act(() => {
      result.current.update(add("波"));
    });
    await waitFor(() => {
      expect(result.current.problem).toBeUndefined();
    });
    expect(storage.write).toHaveBeenLastCalledWith(["海", "波"]);
  });

  test("never lets an older value be stored over a newer one", async () => {
    const first = deferred<undefined>();
    const order: Words[] = [];
    const storage = storageOf(
      () => Promise.resolve([]),
      async (value) => {
        if (value.length === 1) await first.promise;
        order.push(value);
      },
    );
    const result = await render(storage);
    await waitFor(() => {
      expect(order).toEqual([[]]);
    });

    await act(() => {
      result.current.update(add("海"));
    });
    await act(() => {
      result.current.update(add("波"));
    });
    await act(async () => {
      first.resolve(undefined);
      await first.promise;
    });

    await waitFor(() => {
      expect(order).toEqual([[], ["海"], ["海", "波"]]);
    });
  });

  test("ignores a read of a storage that is no longer used", async () => {
    const slow = deferred<Words>();
    const old = storageOf(() => slow.promise);
    const current = storageOf(() => Promise.resolve(["波"]));
    const { result, rerender } = await renderHook(
      ({ storage }: { storage: ValueStorage<Words> }) =>
        useStoredValue(storage),
      { initialProps: { storage: old } },
    );
    await rerender({ storage: current });
    await waitFor(() => {
      expect(result.current.value).toEqual(["波"]);
    });

    await act(async () => {
      slow.resolve(["海"]);
      await slow.promise;
    });

    expect(result.current.value).toEqual(["波"]);
  });
});
