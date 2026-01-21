import { useEffect } from "react";
import type { RefObject } from "react";

export function useStackScroll(
  stack: string[],
  stackBoxRef: RefObject<HTMLDivElement | null>
) {
  useEffect(() => {
    const stackBox = stackBoxRef.current;
    if (!stackBox) {
      return;
    }
    stackBox.scrollTop = stackBox.scrollHeight;
  }, [stack, stackBoxRef]);
}
