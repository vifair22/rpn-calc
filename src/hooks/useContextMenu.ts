import { useEffect, useRef } from "react";
import type { MouseEvent, RefObject } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

type SelectionRange = { text: string; start: number; end: number };

type UseContextMenuOptions = {
  isDev: boolean;
  isMobile: boolean;
  displayValue: string;
  displayValueRef: RefObject<HTMLDivElement | null>;
  stackBoxRef: RefObject<HTMLDivElement | null>;
  inputRef: RefObject<string>;
  cursorRef: RefObject<number>;
  setInputValue: (value: string) => void;
  setCursorIndex: (value: number) => void;
  insertText: (value: string) => void;
};

export function useContextMenu({
  isDev,
  isMobile,
  displayValue,
  displayValueRef,
  stackBoxRef,
  inputRef,
  cursorRef,
  setInputValue,
  setCursorIndex,
  insertText,
}: UseContextMenuOptions) {
  const contextTargetRef = useRef<"entry" | "stack" | null>(null);
  const contextSelectionRef = useRef<SelectionRange | null>(null);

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

  async function handleContextMenu(
    mode: "entry" | "stack",
    event: MouseEvent<HTMLElement>
  ) {
    if (isDev || isMobile) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();

    contextTargetRef.current = mode;
    let canCopy = false;
    let canCut = false;
    let canPaste = false;

    if (mode === "entry") {
      const selection = getEntrySelection();
      contextSelectionRef.current = selection;
      if (selection) {
        canCopy = true;
        canCut = true;
      }
      try {
        const clipboardText = await navigator.clipboard.readText();
        canPaste = clipboardText.trim().length > 0;
      } catch {
        canPaste = false;
      }
    } else {
      const selection = window.getSelection();
      let text = "";
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const stackBox = stackBoxRef.current;
        if (
          stackBox &&
          stackBox.contains(range.startContainer) &&
          stackBox.contains(range.endContainer)
        ) {
          text = selection.toString().trim();
        }
      }
      contextSelectionRef.current = text
        ? { text, start: 0, end: text.length }
        : null;
      canCopy = text.length > 0;
      canCut = false;
      canPaste = false;
    }

    await invoke("show_context_menu", {
      x: event.clientX,
      y: event.clientY,
      canCut,
      canCopy,
      canPaste,
    });
  }

  async function handleContextMenuAction(action: string) {
    const target = contextTargetRef.current;
    const selection = contextSelectionRef.current;
    if (target === "stack") {
      if (action === "copy" && selection?.text) {
        try {
          await navigator.clipboard.writeText(selection.text);
        } catch {
          // Ignore clipboard errors.
        }
      }
      return;
    }

    if (target !== "entry") {
      return;
    }

    if (action === "copy" && selection?.text) {
      try {
        await navigator.clipboard.writeText(selection.text);
      } catch {
        // Ignore clipboard errors.
      }
      return;
    }

    if (action === "cut" && selection?.text) {
      try {
        await navigator.clipboard.writeText(selection.text);
      } catch {
        // Ignore clipboard errors.
      }
      const current = inputRef.current;
      const updated = `${current.slice(0, selection.start)}${current.slice(selection.end)}`;
      inputRef.current = updated;
      setInputValue(updated);
      cursorRef.current = selection.start;
      setCursorIndex(selection.start);
      window.getSelection()?.removeAllRanges();
      return;
    }

    if (action === "paste") {
      try {
        const clipboardText = await navigator.clipboard.readText();
        if (clipboardText.trim().length === 0) {
          return;
        }
        insertText(clipboardText);
      } catch {
        // Ignore clipboard errors.
      }
    }
  }

  useEffect(() => {
    if (isDev || isMobile) {
      return;
    }
    const unlistenPromise = listen<string>("context_menu_action", (event) => {
      void handleContextMenuAction(event.payload);
    });
    return () => {
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, [isDev, isMobile]);

  return {
    handleEntryContextMenu: (event: MouseEvent<HTMLElement>) =>
      handleContextMenu("entry", event),
    handleStackContextMenu: (event: MouseEvent<HTMLElement>) =>
      handleContextMenu("stack", event),
  };
}
