import { useRef } from "react";
import type { RefObject } from "react";

type UseDeleteHandlerOptions = {
  inputRef: RefObject<string>;
  cursorRef: RefObject<number>;
  deleteForwardInput: () => void;
  clearEntry: () => void;
  clearStack: () => void;
};

export function useDeleteHandler({
  inputRef,
  cursorRef,
  deleteForwardInput,
  clearEntry,
  clearStack,
}: UseDeleteHandlerOptions) {
  const deleteArmedRef = useRef(false);
  const deleteTimerRef = useRef<number | null>(null);

  function handleDelete() {
    const current = inputRef.current;
    const cursor = cursorRef.current;
    if (cursor < current.length) {
      deleteForwardInput();
      deleteArmedRef.current = false;
      if (deleteTimerRef.current !== null) {
        window.clearTimeout(deleteTimerRef.current);
        deleteTimerRef.current = null;
      }
      return;
    }
    if (deleteTimerRef.current !== null) {
      window.clearTimeout(deleteTimerRef.current);
      deleteTimerRef.current = null;
    }
    const isArmed = deleteArmedRef.current;
    const isEmpty = current.trim().length === 0;
    if (isArmed && isEmpty) {
      deleteArmedRef.current = false;
      clearStack();
      return;
    }
    deleteArmedRef.current = true;
    deleteTimerRef.current = window.setTimeout(() => {
      deleteArmedRef.current = false;
      deleteTimerRef.current = null;
    }, 700);
    clearEntry();
  }

  return handleDelete;
}
