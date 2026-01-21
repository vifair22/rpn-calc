import { useEffect, useRef, useState } from "react";

export function useCaretSteady(cursorIndex: number) {
  const [caretSteady, setCaretSteady] = useState(false);
  const caretTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (caretTimerRef.current !== null) {
      window.clearTimeout(caretTimerRef.current);
    }
    setCaretSteady(true);
    caretTimerRef.current = window.setTimeout(() => {
      setCaretSteady(false);
      caretTimerRef.current = null;
    }, 400);
    return () => {
      if (caretTimerRef.current !== null) {
        window.clearTimeout(caretTimerRef.current);
        caretTimerRef.current = null;
      }
    };
  }, [cursorIndex]);

  return caretSteady;
}
