import { useEffect, useRef, useState } from "react";
import { countDigits } from "../utils/format";

export function useEntryInput() {
  const [inputValue, setInputValue] = useState("");
  const [cursorIndex, setCursorIndex] = useState(0);
  const inputRef = useRef("");
  const cursorRef = useRef(0);

  useEffect(() => {
    inputRef.current = inputValue;
    if (cursorRef.current > inputValue.length) {
      setCursorIndex(inputValue.length);
    }
  }, [inputValue]);

  useEffect(() => {
    cursorRef.current = cursorIndex;
  }, [cursorIndex]);

  function appendInput(next: string) {
    const current = inputRef.current;
    const cursor = cursorRef.current;
    if (next === "." && current.includes(".")) {
      return;
    }
    if (next >= "0" && next <= "9" && countDigits(current) >= 29) {
      return;
    }
    const insertIndex = Math.min(cursor, current.length);
    const updated = `${current.slice(0, insertIndex)}${next}${current.slice(insertIndex)}`;
    inputRef.current = updated;
    setInputValue(updated);
    const nextCursor = insertIndex + 1;
    cursorRef.current = nextCursor;
    setCursorIndex(nextCursor);
  }

  function insertText(text: string) {
    let current = inputRef.current;
    let cursor = cursorRef.current;
    let allowMinus = cursor === 0 && !current.startsWith("-");
    let hasDot = current.includes(".");
    let remainingDigits = 29 - countDigits(current);
    let insert = "";

    for (const ch of text) {
      if (ch >= "0" && ch <= "9") {
        if (remainingDigits <= 0) {
          continue;
        }
        insert += ch;
        remainingDigits -= 1;
        continue;
      }
      if (ch === "." && !hasDot) {
        insert += ch;
        hasDot = true;
        continue;
      }
      if (ch === "-" && allowMinus) {
        current = `-${current}`;
        cursor += 1;
        allowMinus = false;
      }
    }

    if (!insert && current === inputRef.current && cursor === cursorRef.current) {
      return;
    }

    const updated = `${current.slice(0, cursor)}${insert}${current.slice(cursor)}`;
    inputRef.current = updated;
    setInputValue(updated);
    const nextCursor = cursor + insert.length;
    cursorRef.current = nextCursor;
    setCursorIndex(nextCursor);
  }

  function backspaceInput() {
    const current = inputRef.current;
    const cursor = cursorRef.current;
    const deleteIndex = Math.min(cursor, current.length);
    if (deleteIndex === 0) {
      return;
    }
    const updated = `${current.slice(0, deleteIndex - 1)}${current.slice(deleteIndex)}`;
    inputRef.current = updated;
    setInputValue(updated);
    const nextCursor = Math.max(0, deleteIndex - 1);
    cursorRef.current = nextCursor;
    setCursorIndex(nextCursor);
  }

  function deleteForwardInput() {
    const current = inputRef.current;
    const cursor = cursorRef.current;
    if (cursor >= current.length) {
      return;
    }
    const updated = `${current.slice(0, cursor)}${current.slice(cursor + 1)}`;
    inputRef.current = updated;
    setInputValue(updated);
  }

  function clearEntry() {
    inputRef.current = "";
    setInputValue("");
    cursorRef.current = 0;
    setCursorIndex(0);
  }

  return {
    inputValue,
    setInputValue,
    cursorIndex,
    setCursorIndex,
    inputRef,
    cursorRef,
    appendInput,
    insertText,
    backspaceInput,
    deleteForwardInput,
    clearEntry,
  };
}
