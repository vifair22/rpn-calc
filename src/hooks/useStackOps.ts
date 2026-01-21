import { useState } from "react";
import type { RefObject } from "react";
import { invoke } from "@tauri-apps/api/core";
import { isRecoverableError, normalizeError } from "../utils/errors";

type PopResult = { stack: string[]; value: string | null };

type UseStackOpsOptions = {
  inputValue: string;
  setInputValue: (value: string) => void;
  setCursorIndex: (value: number) => void;
  inputRef: RefObject<string>;
  cursorRef: RefObject<number>;
};

export function useStackOps({
  inputValue,
  setInputValue,
  setCursorIndex,
  inputRef,
  cursorRef,
}: UseStackOpsOptions) {
  const [stack, setStack] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function pushValue() {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      return false;
    }
    try {
      const nextStack = await invoke<string[]>("push", { value: trimmed });
      setStack(nextStack);
      inputRef.current = "";
      setInputValue("");
      cursorRef.current = 0;
      setCursorIndex(0);
      setError(null);
      return true;
    } catch (err) {
      const message = normalizeError(err);
      setError(isRecoverableError(message) ? null : message);
      return false;
    }
  }

  async function pushEntryForOp(trimmed: string) {
    if (!trimmed) {
      return false;
    }
    try {
      await invoke<string[]>("push", { value: trimmed });
      return true;
    } catch (err) {
      const message = normalizeError(err);
      setError(isRecoverableError(message) ? null : message);
      return false;
    }
  }

  async function applyOp(op: string) {
    const trimmed = inputValue.trim();
    const hasEntry = trimmed.length > 0;
    let pushed = false;
    if (hasEntry) {
      pushed = await pushEntryForOp(trimmed);
      if (!pushed) {
        return;
      }
    }
    try {
      const nextStack = await invoke<string[]>("apply", { op });
      setStack(nextStack);
      setError(null);
      if (hasEntry) {
        inputRef.current = "";
        setInputValue("");
        cursorRef.current = 0;
        setCursorIndex(0);
      }
    } catch (err) {
      const message = normalizeError(err);
      if (pushed) {
        try {
          const result = await invoke<PopResult>("pop");
          setStack(result.stack);
        } catch {
          // Ignore pop failures here; we still restore the original entry below.
        }
        inputRef.current = trimmed;
        setInputValue(trimmed);
        cursorRef.current = trimmed.length;
        setCursorIndex(trimmed.length);
      }
      setError(message);
    }
  }

  async function applyUnary(op: string) {
    const trimmed = inputValue.trim();
    const hasEntry = trimmed.length > 0;
    let pushed = false;
    if (hasEntry) {
      pushed = await pushEntryForOp(trimmed);
      if (!pushed) {
        return;
      }
    }
    try {
      const nextStack = await invoke<string[]>("unary", { op });
      setStack(nextStack);
      setError(null);
      if (hasEntry) {
        inputRef.current = "";
        setInputValue("");
        cursorRef.current = 0;
        setCursorIndex(0);
      }
    } catch (err) {
      const message = normalizeError(err);
      if (pushed) {
        try {
          const result = await invoke<PopResult>("pop");
          setStack(result.stack);
        } catch {
          // Ignore pop failures here; we still restore the original entry below.
        }
        inputRef.current = trimmed;
        setInputValue(trimmed);
        cursorRef.current = trimmed.length;
        setCursorIndex(trimmed.length);
      }
      setError(message);
    }
  }

  async function popValue() {
    try {
      const result = await invoke<PopResult>("pop");
      setStack(result.stack);
      if (result.value !== null && result.value !== undefined) {
        inputRef.current = result.value;
        setInputValue(result.value);
        cursorRef.current = result.value.length;
        setCursorIndex(result.value.length);
      }
      setError(null);
    } catch (err) {
      const message = normalizeError(err);
      setError(isRecoverableError(message) ? null : message);
    }
  }

  async function swapValues() {
    try {
      const nextStack = await invoke<string[]>("swap");
      setStack(nextStack);
      setError(null);
    } catch (err) {
      const message = normalizeError(err);
      setError(isRecoverableError(message) ? null : message);
    }
  }

  async function clearStack() {
    try {
      const nextStack = await invoke<string[]>("clear");
      setStack(nextStack);
      setError(null);
    } catch (err) {
      const message = normalizeError(err);
      setError(isRecoverableError(message) ? null : message);
    }
  }

  return {
    stack,
    error,
    setError,
    pushValue,
    applyOp,
    applyUnary,
    popValue,
    swapValues,
    clearStack,
  };
}
