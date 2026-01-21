import { useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { getDisplayMetrics } from "../utils/format";

export function useDisplaySizing(
  displayValue: string,
  displayValueRef: RefObject<HTMLDivElement | null>,
  fontsReady: boolean
) {
  const [displayFontSize, setDisplayFontSize] = useState(3.3);
  const shrinkMarkersRef = useRef<Array<{ count: number; hasSign: boolean }>>([]);

  useLayoutEffect(() => {
    if (!fontsReady) {
      return;
    }
    const el = displayValueRef.current;
    if (!el) {
      return;
    }
    const baseFontSize = 3.3;
    const minFontSize = 0.9;
    const fontStep = 0.1;
    const { count: currentCount, hasSign: currentHasSign } = getDisplayMetrics(displayValue);
    const markers = shrinkMarkersRef.current;
    let nextFontSize = displayFontSize;

    while (markers.length && nextFontSize < baseFontSize) {
      const lastMarker = markers[markers.length - 1];
      const canGrow =
        currentCount < lastMarker.count ||
        (currentCount === lastMarker.count && lastMarker.hasSign && !currentHasSign);
      if (!canGrow) {
        break;
      }
      markers.pop();
      nextFontSize = Math.min(baseFontSize, Number((nextFontSize + fontStep).toFixed(2)));
    }

    el.style.fontSize = `${nextFontSize}rem`;
    while (el.scrollWidth > el.clientWidth && nextFontSize > minFontSize) {
      markers.push({ count: currentCount, hasSign: currentHasSign });
      nextFontSize = Math.max(minFontSize, Number((nextFontSize - fontStep).toFixed(2)));
      el.style.fontSize = `${nextFontSize}rem`;
    }

    if (nextFontSize !== displayFontSize) {
      setDisplayFontSize(nextFontSize);
    }
  }, [displayValue, displayFontSize, fontsReady, displayValueRef]);

  return displayFontSize;
}
