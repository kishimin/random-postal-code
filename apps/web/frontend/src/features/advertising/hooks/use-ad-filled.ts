import { useEffect, useState, type RefObject } from "react";

/**
 * Whether AdSense has filled the ad unit inside `container`.
 *
 * AdSense reports a unit's outcome only by setting `data-ad-status` on the
 * `<ins>`: there is no callback and no event. So the attribute is observed.
 * Any other outcome, "unfilled" and "unfill-optimized" included, and a unit
 * that never loads, all count as not filled.
 * @param {RefObject<HTMLElement | null>} container - The element that holds
 * the unit.
 */
export const useAdFilled = (
  container: RefObject<HTMLElement | null>,
): boolean => {
  const [isFilled, setIsFilled] = useState(false);

  useEffect(() => {
    const element = container.current;
    if (!element) return;

    const readStatus = () => {
      setIsFilled(
        element.querySelector('ins[data-ad-status="filled"]') !== null,
      );
    };
    const observer = new MutationObserver(readStatus);
    observer.observe(element, {
      attributeFilter: ["data-ad-status"],
      subtree: true,
    });
    // A unit filled before this effect ran reports nothing further.
    readStatus();

    return () => {
      observer.disconnect();
    };
  }, [container]);

  return isFilled;
};
