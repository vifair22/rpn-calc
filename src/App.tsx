import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import "./App.css";
import packageJson from "../package.json";
import WindowBar from "./components/WindowBar";
import SettingsView from "./components/SettingsView";
import StackBox from "./components/StackBox";
import Display from "./components/Display";
import Keypad from "./components/Keypad";
import { useAppWindowLifecycle } from "./hooks/useAppWindowLifecycle";
import { useUpdateStatusListener } from "./hooks/useUpdateStatusListener";
import { useSettingsStore } from "./hooks/useSettingsStore";
import { useEntryInput } from "./hooks/useEntryInput";
import { useStackOps } from "./hooks/useStackOps";
import { useDeleteHandler } from "./hooks/useDeleteHandler";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useContextMenu } from "./hooks/useContextMenu";
import { useDisplaySizing } from "./hooks/useDisplaySizing";
import { useCaretSteady } from "./hooks/useCaretSteady";
import { useStackScroll } from "./hooks/useStackScroll";
import { useErrorTimeout } from "./hooks/useErrorTimeout";
import { formatDisplayValue, formatFixed } from "./utils/format";

function App() {
  const releasesUrl = "https://git.airies.net/vifair22/rpn-calc/-/releases";
  const [view, setView] = useState<"calc" | "settings">("calc");
  const [activeKeys, setActiveKeys] = useState<Set<string>>(new Set());
  const isDev = import.meta.env.DEV;
  const stackBoxRef = useRef<HTMLDivElement | null>(null);
  const displayValueRef = useRef<HTMLDivElement | null>(null);
  const activeKeyTimersRef = useRef<Map<string, number>>(new Map());

  const { appWindow, fontsReady, showContent, isMobile } = useAppWindowLifecycle(isDev);
  useUpdateStatusListener();

  const { fixedDecimals, setFixedDecimals, theme, setTheme } = useSettingsStore();
  const {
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
  } = useEntryInput();

  const {
    stack,
    error,
    setError,
    pushValue,
    applyOp,
    applyUnary,
    popValue,
    swapValues,
    clearStack,
  } = useStackOps({
    inputValue,
    setInputValue,
    setCursorIndex,
    inputRef,
    cursorRef,
  });

  const handleDelete = useDeleteHandler({
    inputRef,
    cursorRef,
    deleteForwardInput,
    clearEntry,
    clearStack,
  });

  function toggleSign() {
    const trimmed = inputRef.current.trim();
    if (!trimmed) {
      void applyUnary("neg");
      return;
    }
    const current = inputRef.current;
    const cursor = cursorRef.current;
    if (current.startsWith("-")) {
      const updated = current.slice(1);
      inputRef.current = updated;
      setInputValue(updated);
      const nextCursor = Math.max(0, cursor - 1);
      cursorRef.current = nextCursor;
      setCursorIndex(nextCursor);
    } else {
      const updated = `-${current}`;
      inputRef.current = updated;
      setInputValue(updated);
      const nextCursor = cursor + 1;
      cursorRef.current = nextCursor;
      setCursorIndex(nextCursor);
    }
  }

  const highlightKey = useCallback((key: string) => {
    setActiveKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
    const timers = activeKeyTimersRef.current;
    const existing = timers.get(key);
    if (existing !== undefined) {
      window.clearTimeout(existing);
    }
    const timeoutId = window.setTimeout(() => {
      setActiveKeys((prev) => {
        if (!prev.has(key)) {
          return prev;
        }
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      timers.delete(key);
    }, 125);
    timers.set(key, timeoutId);
  }, []);

  useEffect(() => {
    return () => {
      const timers = activeKeyTimersRef.current;
      timers.forEach((timeoutId) => window.clearTimeout(timeoutId));
      timers.clear();
    };
  }, []);

  const displayValue = formatDisplayValue(inputValue);

  useKeyboardShortcuts({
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
    onHighlightKey: highlightKey,
  });

  const caretIndex = Math.min(cursorIndex, displayValue.length);
  const displayLabel = error ? error : "Entry";
  const displayFontSize = useDisplaySizing(displayValue, displayValueRef, fontsReady);
  const caretSteady = useCaretSteady(cursorIndex);

  useStackScroll(stack, stackBoxRef);
  useErrorTimeout(error, setError);

  const { handleEntryContextMenu, handleStackContextMenu } = useContextMenu({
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
  });

  function formatStackValue(raw: string) {
    if (fixedDecimals !== null) {
      return formatFixed(raw, fixedDecimals);
    }
    return raw;
  }

  function handleDragStart(event: MouseEvent<HTMLDivElement>) {
    if (event.button !== 0) {
      return;
    }
    appWindow.startDragging();
  }

  return (
    <div
      className={`app-shell${showContent ? "" : " app-loading"}`}
      onContextMenu={(event) => {
        if (!isDev) {
          event.preventDefault();
        }
      }}
    >
      {!showContent && (
        <div className="app-loader" aria-hidden="true">
          <img src="/app-icon.png" alt="" />
        </div>
      )}
      <div className="app-content">
        {!isMobile && (
          <WindowBar
            onDragStart={handleDragStart}
            onMinimize={() => appWindow.minimize()}
            onClose={() => appWindow.close()}
          />
        )}

        <main className="container">
          {view === "settings" ? (
            <SettingsView
              releasesUrl={releasesUrl}
              version={packageJson.version}
              theme={theme}
              setTheme={setTheme}
              fixedDecimals={fixedDecimals}
              setFixedDecimals={setFixedDecimals}
              onBack={() => setView("calc")}
            />
          ) : (
            <section className="content">
              <StackBox
                stack={stack}
                formatStackValue={formatStackValue}
                stackBoxRef={stackBoxRef}
                onContextMenu={(event) => {
                  if (!isDev) {
                    void handleStackContextMenu(event);
                  }
                }}
              />

              <div className="calculator">
                <Display
                  displayLabel={displayLabel}
                  displayValue={displayValue}
                  caretIndex={caretIndex}
                  caretSteady={caretSteady}
                  displayFontSize={displayFontSize}
                  error={error}
                  displayValueRef={displayValueRef}
                  onContextMenu={(event) => {
                    if (!isDev) {
                      void handleEntryContextMenu(event);
                    }
                  }}
                />

                <Keypad
                  onPush={() => void pushValue()}
                  onPop={() => void popValue()}
                  onSwap={() => void swapValues()}
                  onOpenSettings={() => setView("settings")}
                  onUnary={(op) => void applyUnary(op)}
                  onOp={(op) => void applyOp(op)}
                  onClearEntry={clearEntry}
                  onClearStack={() => void clearStack()}
                  onBackspace={backspaceInput}
                  onAppend={appendInput}
                  onToggleSign={toggleSign}
                  activeKeys={activeKeys}
                />
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
