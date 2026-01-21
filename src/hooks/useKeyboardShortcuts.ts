import { useEffect } from "react";
import type { RefObject } from "react";

type UseKeyboardShortcutsOptions = {
  isDev: boolean;
  view: "calc" | "settings";
  setView: (view: "calc" | "settings") => void;
  displayValue: string;
  displayValueRef: RefObject<HTMLDivElement | null>;
  stackBoxRef: RefObject<HTMLDivElement | null>;
  inputRef: RefObject<string>;
  cursorRef: RefObject<number>;
  setInputValue: (value: string) => void;
  setCursorIndex: (value: number) => void;
  appendInput: (value: string) => void;
  insertText: (value: string) => void;
  applyOp: (op: string) => void;
  swapValues: () => void;
  toggleSign: () => void;
  pushValue: () => void;
  backspaceInput: () => void;
  handleDelete: () => void;
  onHighlightKey?: (value: string) => void;
};

export function useKeyboardShortcuts({
  isDev,
  view,
  setView,
  displayValue,
  displayValueRef,
  stackBoxRef,
  inputRef,
  cursorRef,
  setInputValue,
  setCursorIndex,
  appendInput,
  insertText,
  applyOp,
  swapValues,
  toggleSign,
  pushValue,
  backspaceInput,
  handleDelete,
  onHighlightKey,
}: UseKeyboardShortcutsOptions) {
  useEffect(() => {
    function getEntrySelection() {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) {
        return null;
      }
      const range = selection.getRangeAt(0);
      const container = displayValueRef.current;
      if (!container) {
        return null;
      }
      if (!container.contains(range.startContainer) || !container.contains(range.endContainer)) {
        return null;
      }
      if (!displayValue) {
        return null;
      }
      const startRange = document.createRange();
      startRange.selectNodeContents(container);
      startRange.setEnd(range.startContainer, range.startOffset);
      const start = startRange.toString().replace(/\u00a0/g, "").length;

      const endRange = document.createRange();
      endRange.selectNodeContents(container);
      endRange.setEnd(range.endContainer, range.endOffset);
      const end = endRange.toString().replace(/\u00a0/g, "").length;

      const [from, to] = start <= end ? [start, end] : [end, start];
      if (from === to) {
        return null;
      }
      const text = displayValue.slice(from, to);
      if (!text) {
        return null;
      }
      return { start: from, end: to, text };
    }

    function getStackSelectionText() {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) {
        return "";
      }
      const range = selection.getRangeAt(0);
      const stackBox = stackBoxRef.current;
      if (
        !stackBox ||
        !stackBox.contains(range.startContainer) ||
        !stackBox.contains(range.endContainer)
      ) {
        return "";
      }
      return selection.toString().trim();
    }

    function selectEntryAll() {
      const container = displayValueRef.current;
      if (!container) {
        return;
      }
      const range = document.createRange();
      range.selectNodeContents(container);
      const selection = window.getSelection();
      if (!selection) {
        return;
      }
      selection.removeAllRanges();
      selection.addRange(range);
    }

    function getHighlightKey(key: string) {
      if (key >= "0" && key <= "9") {
        return key;
      }
      if (key === "." || key === "-" || key === "+" || key === "*" || key === "/" || key === "%") {
        return key;
      }
      if (key === "s" || key === "S") {
        return "s";
      }
      if (key === "n" || key === "N") {
        return "n";
      }
      if (key === "Enter" || key === "Backspace" || key === "Delete") {
        return key;
      }
      return null;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (!isDev) {
        const isReloadKey =
          event.key === "F5" ||
          ((event.ctrlKey || event.metaKey) &&
            (event.key === "r" || event.key === "R"));
        if (isReloadKey) {
          event.preventDefault();
          return;
        }
      }
      const isMod = event.metaKey || event.ctrlKey;
      if (isMod && (event.key === "a" || event.key === "A")) {
        event.preventDefault();
        if (view === "settings") {
          return;
        }
        selectEntryAll();
        return;
      }
      if (isMod && (event.key === "c" || event.key === "C")) {
        event.preventDefault();
        const selection = getEntrySelection();
        const stackText = selection?.text ? "" : getStackSelectionText();
        const text = selection?.text ?? stackText;
        if (!text) {
          return;
        }
        navigator.clipboard.writeText(text).catch(() => {
          // Ignore clipboard errors.
        });
        return;
      }
      if (isMod && (event.key === "x" || event.key === "X")) {
        event.preventDefault();
        const selection = getEntrySelection();
        if (selection?.text) {
          navigator.clipboard.writeText(selection.text).catch(() => {
            // Ignore clipboard errors.
          });
          const current = inputRef.current;
          const updated = `${current.slice(0, selection.start)}${current.slice(selection.end)}`;
          inputRef.current = updated;
          setInputValue(updated);
          cursorRef.current = selection.start;
          setCursorIndex(selection.start);
          window.getSelection()?.removeAllRanges();
        }
        return;
      }
      if (isMod && (event.key === "v" || event.key === "V")) {
        event.preventDefault();
        navigator.clipboard
          .readText()
          .then((clipboardText) => {
            if (clipboardText.trim().length === 0) {
              return;
            }
            insertText(clipboardText);
          })
          .catch(() => {
            // Ignore clipboard errors.
          });
        return;
      }
      if (isMod && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault();
        if (event.key === "ArrowLeft") {
          cursorRef.current = 0;
          setCursorIndex(0);
          return;
        }
        const endIndex = inputRef.current.length;
        cursorRef.current = endIndex;
        setCursorIndex(endIndex);
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const { key } = event;
      const highlightKey = getHighlightKey(key);

      if (view === "settings") {
        if (key === "Escape") {
          event.preventDefault();
          setView("calc");
        }
        return;
      }

      if (key === "Escape") {
        return;
      }

      if (key >= "0" && key <= "9") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        appendInput(key);
        return;
      }

      if (key === ".") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        appendInput(".");
        return;
      }

      if (key === "-") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        applyOp("-");
        return;
      }

      if (key === "+" || key === "*" || key === "/" || key === "%") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        applyOp(key);
        return;
      }

      if (key === "s" || key === "S") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        swapValues();
        return;
      }

      if (key === "n" || key === "N") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        toggleSign();
        return;
      }

      if (key === "Enter") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        pushValue();
        return;
      }

      if (key === "ArrowLeft") {
        event.preventDefault();
        const nextCursor = Math.max(0, cursorRef.current - 1);
        cursorRef.current = nextCursor;
        setCursorIndex(nextCursor);
        return;
      }

      if (key === "ArrowRight") {
        event.preventDefault();
        const nextCursor = Math.min(inputRef.current.length, cursorRef.current + 1);
        cursorRef.current = nextCursor;
        setCursorIndex(nextCursor);
        return;
      }

      if (key === "Home") {
        event.preventDefault();
        cursorRef.current = 0;
        setCursorIndex(0);
        return;
      }

      if (key === "End") {
        event.preventDefault();
        const endIndex = inputRef.current.length;
        cursorRef.current = endIndex;
        setCursorIndex(endIndex);
        return;
      }

      if (key === "Backspace") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        backspaceInput();
        return;
      }

      if (key === "Delete") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        handleDelete();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    isDev,
    view,
    setView,
    displayValue,
    displayValueRef,
    stackBoxRef,
    inputRef,
    cursorRef,
    setInputValue,
    setCursorIndex,
    appendInput,
    insertText,
    applyOp,
    swapValues,
    toggleSign,
    pushValue,
    backspaceInput,
    handleDelete,
    onHighlightKey,
  ]);
}
