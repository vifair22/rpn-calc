import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Store } from "@tauri-apps/plugin-store";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import "./App.css";
import packageJson from "../package.json";

function App() {
  const releasesUrl = "https://git.airies.net/vifair22/rpn-calc/-/releases";
  const [stack, setStack] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"calc" | "settings">("calc");
  const [fixedDecimals, setFixedDecimals] = useState<number | null>(null);
  type Theme = "system" | "light" | "dark";
  const [theme, setTheme] = useState<Theme>("system");
  const [cursorIndex, setCursorIndex] = useState(0);
  const [caretSteady, setCaretSteady] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [displayFontSize, setDisplayFontSize] = useState(3.3);
  const [showContent, setShowContent] = useState(false);
  const [splashReady, setSplashReady] = useState(false);
  const isDev = import.meta.env.DEV;
  const inputRef = useRef("");
  const cursorRef = useRef(0);
  const displayValueRef = useRef<HTMLDivElement | null>(null);
  const contextTargetRef = useRef<"entry" | "stack" | null>(null);
  const contextSelectionRef = useRef<{ text: string; start: number; end: number } | null>(null);
  const shrinkMarkersRef = useRef<Array<{ count: number; hasSign: boolean }>>([]);
  const appWindow = getCurrentWindow();
  type PopResult = { stack: string[]; value: string | null };
  const deleteArmedRef = useRef(false);
  const deleteTimerRef = useRef<number | null>(null);
  const caretTimerRef = useRef<number | null>(null);
  const stackBoxRef = useRef<HTMLDivElement | null>(null);
  const settingsStoreRef = useRef<Store | null>(null);
  const settingsLoadedRef = useRef(false);
  type UpdateStatus = { level: string; message: string };

  useEffect(() => {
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
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const { key } = event;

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
        appendInput(key);
        return;
      }

      if (key === ".") {
        event.preventDefault();
        appendInput(".");
        return;
      }

      if (key === "-") {
        event.preventDefault();
        applyOp("-");
        return;
      }

      if (key === "+" || key === "*" || key === "/" || key === "%") {
        event.preventDefault();
        applyOp(key);
        return;
      }

      if (key === "s" || key === "S") {
        event.preventDefault();
        swapValues();
        return;
      }

      if (key === "n" || key === "N") {
        event.preventDefault();
        toggleSign();
        return;
      }

      if (key === "Enter") {
        event.preventDefault();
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
        backspaceInput();
        return;
      }

      if (key === "Delete") {
        event.preventDefault();
        handleDelete();
        return;
      }

    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [appendInput, applyOp, backspaceInput, clearEntry, inputValue, pushValue, view, isDev]);

  useEffect(() => {
    const unlistenPromise = listen<UpdateStatus>("update_status", (event) => {
      const { level, message } = event.payload;
      const prefix = "[update]";
      if (level === "warning") {
        console.warn(prefix, message);
        return;
      }
      if (level === "error") {
        console.error(prefix, message);
        return;
      }
      console.info(prefix, message);
    });
    return () => {
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  useEffect(() => {
    inputRef.current = inputValue;
    if (cursorRef.current > inputValue.length) {
      setCursorIndex(inputValue.length);
    }
  }, [inputValue]);

  useEffect(() => {
    const platform = navigator.userAgent ?? "";
    if (platform.includes("Mac")) {
      document.documentElement.dataset.platform = "macos";
    } else {
      delete document.documentElement.dataset.platform;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fontSet = document.fonts;
    const timeoutId = window.setTimeout(() => {
      if (!cancelled) {
        setFontsReady(true);
      }
    }, 1500);
    if (!fontSet || !fontSet.ready) {
      setFontsReady(true);
      return () => {
        cancelled = true;
        window.clearTimeout(timeoutId);
      };
    }
    fontSet.ready
      .then(() => {
        if (!cancelled) {
          setFontsReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFontsReady(true);
        }
      });
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [appWindow]);

  useEffect(() => {
    if (!fontsReady) {
      return;
    }
    const timer = window.setTimeout(() => {
      setShowContent(true);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [fontsReady]);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    const ready = () => {
      if (!cancelled) {
        setSplashReady(true);
      }
    };
    img.onload = ready;
    img.onerror = ready;
    img.src = "/app-icon.png";
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!splashReady) {
      return;
    }
    void appWindow.show();
  }, [appWindow, splashReady]);

  useEffect(() => {
    if (isDev) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (!showContent) {
        void appWindow.close();
      }
    }, 30000);
    return () => window.clearTimeout(timer);
  }, [appWindow, isDev, showContent]);

  useEffect(() => {
    cursorRef.current = cursorIndex;
  }, [cursorIndex]);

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

  useEffect(() => {
    if (!error) {
      return;
    }
    const timer = window.setTimeout(() => {
      setError(null);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    const stackBox = stackBoxRef.current;
    if (!stackBox) {
      return;
    }
    stackBox.scrollTop = stackBox.scrollHeight;
  }, [stack]);


  useEffect(() => {
    let store: Store | null = null;
    let cancelled = false;
    let idleHandle: number | null = null;
    let timeoutHandle: number | null = null;
    const loadSettings = async () => {
      try {
        console.info("[settings] loading store");
        store = await Store.load("settings.json");
        settingsStoreRef.current = store;
        console.info("[settings] store loaded");
        const stored = await store.get<number | null>("fixedDecimals");
        if (cancelled) {
          return;
        }
        if (typeof stored === "number") {
          console.info("[settings] fixedDecimals loaded", stored);
          setFixedDecimals(stored);
        } else {
          console.info("[settings] fixedDecimals default (auto)");
          setFixedDecimals(null);
        }
        const storedTheme = await store.get<string | null>("theme");
        if (cancelled) {
          return;
        }
        if (storedTheme === "light" || storedTheme === "dark" || storedTheme === "system") {
          console.info("[settings] theme loaded", storedTheme);
          setTheme(storedTheme);
        } else {
          console.info("[settings] theme default (system)");
          setTheme("system");
        }
        settingsLoadedRef.current = true;
      } catch (error) {
        console.warn("[settings] load failed", error);
        if (!cancelled) {
          setFixedDecimals(null);
          setTheme("system");
        }
        settingsLoadedRef.current = true;
      }
    };
    const idleApi = window as Window & {
      requestIdleCallback?: (callback: IdleRequestCallback, options?: IdleRequestOptions) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    if (idleApi.requestIdleCallback) {
      idleHandle = idleApi.requestIdleCallback(() => {
        if (!cancelled) {
          loadSettings();
        }
      }, { timeout: 1500 });
    } else {
      timeoutHandle = window.setTimeout(() => {
        if (!cancelled) {
          loadSettings();
        }
      }, 0);
    }
    return () => {
      cancelled = true;
      if (idleHandle !== null && idleApi.cancelIdleCallback) {
        idleApi.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle !== null) {
        window.clearTimeout(timeoutHandle);
      }
    };
  }, []);

  useEffect(() => {
    const store = settingsStoreRef.current;
    if (!store || !settingsLoadedRef.current) {
      return;
    }
    (async () => {
      try {
        console.info("[settings] saving fixedDecimals", fixedDecimals);
        await store.set("fixedDecimals", fixedDecimals);
        await store.save();
        console.info("[settings] saved");
      } catch (error) {
        console.warn("[settings] save failed", error);
        // Ignore persistence failures; this should not block usage.
      }
    })();
  }, [fixedDecimals]);

  useEffect(() => {
    const store = settingsStoreRef.current;
    if (!store || !settingsLoadedRef.current) {
      return;
    }
    (async () => {
      try {
        console.info("[settings] saving theme", theme);
        await store.set("theme", theme);
        await store.save();
        console.info("[settings] saved");
      } catch (error) {
        console.warn("[settings] save failed", error);
        // Ignore persistence failures; this should not block usage.
      }
    })();
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") {
      root.removeAttribute("data-theme");
      return;
    }
    root.setAttribute("data-theme", theme);
  }, [theme]);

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

  function countDigits(value: string) {
    let count = 0;
    for (const ch of value) {
      if (ch >= "0" && ch <= "9") {
        count += 1;
      }
    }
    return count;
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

  function clearEntry() {
    inputRef.current = "";
    setInputValue("");
    cursorRef.current = 0;
    setCursorIndex(0);
  }

  function toggleSign() {
    const trimmed = inputRef.current.trim();
    if (!trimmed) {
      applyUnary("neg");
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

  function normalizeError(err: unknown) {
    const raw = err instanceof Error ? err.message : String(err);
    const map: Record<string, string> = {
      "need at least two values for addition": "Need 2 values",
      "need at least two values for subtraction": "Need 2 values",
      "need at least two values for multiplication": "Need 2 values",
      "need at least two values for division": "Need 2 values",
      "need at least two values for modulo": "Need 2 values",
      "need at least two values to swap": "Need 2 values",
      "need at least two values for power": "Need 2 values",
      "need at least one value for reciprocal": "Need 1 value",
      "need at least one value for square": "Need 1 value",
      "need at least one value for square root": "Need 1 value",
      "square root of negative": "Invalid",
      "need at least one value for negate": "Need 1 value",
      "exponent must be integer": "Int exponent",
      "exponent out of range": "Exponent range",
      "division by zero": "Div by 0",
      "invalid number": "Invalid",
      "number too large": "Too large",
      "overflow": "Overflow",
      "value is required": "Value required",
    };
    return map[raw] ?? raw;
  }

  function isRecoverableError(message: string) {
    const recoverable = [
      "need at least two values",
      "division by zero",
      "invalid number",
      "value is required",
    ];
    return recoverable.some((text) => message.includes(text));
  }

  const displayValue = formatDisplayValue(inputValue);
  const caretIndex = Math.min(cursorIndex, displayValue.length);
  const displayLabel = error ? error : "Entry";

  function formatDisplayValue(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) {
      return "";
    }
    if (trimmed === "-") {
      return trimmed;
    }
    return trimmed;
  }

  function getDisplayMetrics(value: string) {
    if (!value) {
      return { count: 0, hasSign: false };
    }
    const hasSign = value.startsWith("-") || value.startsWith("+");
    let normalized = value;
    if (hasSign) {
      normalized = normalized.slice(1);
    }
    return { count: normalized.split(".").join("").length, hasSign };
  }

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
  }, [displayValue, displayFontSize, fontsReady]);

  function formatStackValue(raw: string) {
    if (fixedDecimals !== null) {
      return formatFixed(raw, fixedDecimals);
    }
    return raw;
  }

  function formatFixed(raw: string, places: number) {
    let sign = "";
    let value = raw;
    if (value.startsWith("-")) {
      sign = "-";
      value = value.slice(1);
    }
    const parts = value.split(".");
    const intPart = parts[0] ?? "0";
    const fracPart = parts[1] ?? "";
    const rounded = roundToPlaces(intPart, fracPart, places);
    return `${sign}${rounded}`;
  }

  function roundToPlaces(intPart: string, fracPart: string, places: number) {
    const paddedFrac = fracPart.padEnd(places + 1, "0");
    const roundDigit = paddedFrac[places] ?? "0";
    let frac = paddedFrac.slice(0, places);
    let intDigits = intPart === "" ? "0" : intPart;
    if (roundDigit >= "5") {
      let carry = 1;
      const fracArr = frac.split("");
      for (let i = fracArr.length - 1; i >= 0; i -= 1) {
        const next = fracArr[i].charCodeAt(0) - 48 + carry;
        if (next >= 10) {
          fracArr[i] = "0";
          carry = 1;
        } else {
          fracArr[i] = String.fromCharCode(48 + next);
          carry = 0;
          break;
        }
      }
      frac = fracArr.join("");
      if (carry === 1) {
        let carryInt = 1;
        const intArr = intDigits.split("");
        for (let i = intArr.length - 1; i >= 0; i -= 1) {
          const next = intArr[i].charCodeAt(0) - 48 + carryInt;
          if (next >= 10) {
            intArr[i] = "0";
            carryInt = 1;
          } else {
            intArr[i] = String.fromCharCode(48 + next);
            carryInt = 0;
            break;
          }
        }
        if (carryInt === 1) {
          intArr.unshift("1");
        }
        intDigits = intArr.join("");
      }
    }
    if (places === 0) {
      return intDigits;
    }
    return `${intDigits}.${frac}`;
  }

  function handleDragStart(event: React.MouseEvent<HTMLDivElement>) {
    if (event.button !== 0) {
      return;
    }
    appWindow.startDragging();
  }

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
    if (
      !container.contains(range.startContainer) ||
      !container.contains(range.endContainer)
    ) {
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
    event: React.MouseEvent<HTMLElement>
  ) {
    if (isDev) {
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
    if (isDev) {
      return;
    }
    const unlistenPromise = listen<string>("context_menu_action", (event) => {
      void handleContextMenuAction(event.payload);
    });
    return () => {
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, [isDev]);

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
      {(
        <div className="window-bar" onMouseDown={handleDragStart}>
          <div className="window-drag" data-tauri-drag-region>
            <span className="window-title">RPN Calc</span>
          </div>
          <div className="window-controls" onMouseDown={(event) => event.stopPropagation()}>
            <button
              type="button"
              onClick={() => appWindow.minimize()}
              aria-label="Minimize"
            >
              <span className="window-icon">remove</span>
            </button>
            <button type="button" onClick={() => appWindow.close()} aria-label="Close">
              <span className="window-icon">close</span>
            </button>
          </div>
        </div>
      )}

      <main className="container">
        {view === "settings" ? (
          <section className="content settings-view">
            <div className="settings-header">
              <button
                type="button"
                className="key util settings-back"
                onClick={() => setView("calc")}
              >
                <span className="key-icon">arrow_back</span>
                Back
              </button>
              <div className="settings-title">Settings</div>
            </div>
            <div className="settings-scroll">
            <div className="settings-body">
              <label className="settings-row">
                <span>Theme</span>
                <select
                  value={theme}
                  onChange={(event) => {
                    const next = event.target.value as Theme;
                    setTheme(next);
                  }}
                >
                  <option value="system">System</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </label>
              <label className="settings-row">
                <span>Fixed decimals</span>
                <select
                  value={fixedDecimals === null ? "auto" : String(fixedDecimals)}
                  onChange={(event) => {
                    const next = event.target.value;
                    setFixedDecimals(next === "auto" ? null : Number(next));
                  }}
                >
                  <option value="auto">Auto</option>
                  <option value="0">0</option>
                  <option value="1">1</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                  <option value="4">4</option>
                  <option value="5">5</option>
                  <option value="6">6</option>
                  <option value="7">7</option>
                  <option value="8">8</option>
                </select>
              </label>
              <div className="settings-section">
                <div className="settings-section-title">Keyboard guide</div>
                <div className="settings-kb">
                  <span className="settings-key">0–9</span>
                  <span>Enter digits</span>
                  <span className="settings-key">.</span>
                  <span>Decimal point</span>
                  <span className="settings-key">+</span>
                  <span>Add</span>
                  <span className="settings-key">-</span>
                  <span>Subtract</span>
                  <span className="settings-key">*</span>
                  <span>Multiply</span>
                  <span className="settings-key">/</span>
                  <span>Divide</span>
                  <span className="settings-key">%</span>
                  <span>Modulo</span>
                  <span className="settings-key">Enter</span>
                  <span>Push</span>
                  <span className="settings-key">Backspace</span>
                  <span>Delete last digit</span>
                  <span className="settings-key">Delete</span>
                  <span>Clear entry (x2 clears stack)</span>
                  <span className="settings-key">S</span>
                  <span>Swap</span>
                  <span className="settings-key">N</span>
                  <span>Toggle sign</span>
                </div>
              </div>
            </div>
            </div>
            <div className="settings-credits">
              <span>© 2026 Vincent Fairfield</span>
              <a href={releasesUrl} target="_blank" rel="noreferrer">
                v{packageJson.version}
              </a>
              <a
                href="https://git.airies.net/vifair22/rpn-calc"
                target="_blank"
                rel="noreferrer"
              >
                GitLab
              </a>
            </div>
          </section>
        ) : (
          <section className="content">
            <div
              className="stack-box"
              ref={stackBoxRef}
              onContextMenu={(event) => {
                if (!isDev) {
                  void handleContextMenu("stack", event);
                }
              }}
            >
              {stack.length === 0 ? (
                <div className="stack-empty">Stack is empty.</div>
              ) : (
                <div className="stack-lines">
                  {stack.map((value, index) => (
                    <div className="stack-line" key={`${value}-${index}`}>
                      {formatStackValue(value)}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="calculator">
              <div className="display">
                <div className={`display-label${error ? " display-label-error" : ""}`}>
                  {displayLabel}
                </div>
                <div
                  className={`display-value${error ? " display-error" : ""}`}
                  ref={displayValueRef}
                  style={{ fontSize: `${displayFontSize}rem` }}
                  onContextMenu={(event) => {
                    if (!isDev) {
                      void handleContextMenu("entry", event);
                    }
                  }}
                >
                  <span className={`display-left${caretSteady ? " caret-steady" : ""}`}>
                    {displayValue.slice(0, caretIndex) || "\u00a0"}
                  </span>
                  <span className="display-right">{displayValue.slice(caretIndex)}</span>
                </div>
              </div>

              <div className="keypad">
                <button type="button" className="key stack-op" onClick={pushValue}>
                  Push
                </button>
                <button type="button" className="key stack-op" onClick={popValue}>
                  Pop
                </button>
                <button type="button" className="key stack-op" onClick={swapValues}>
                  Swap
                </button>
                <button
                  type="button"
                  className="key util"
                  onClick={() => setView("settings")}
                  aria-label="Settings"
                >
                  <span className="key-icon">settings</span>
                </button>

                <button type="button" className="key op" onClick={() => applyUnary("inv")}>
                  1/x
                </button>
                <button type="button" className="key op" onClick={() => applyUnary("sqr")}>
                  x^2
                </button>
                <button type="button" className="key op" onClick={() => applyUnary("sqrt")}>
                  sqrt
                </button>
                <button type="button" className="key op" onClick={() => applyOp("pow")}>
                  y^x
                </button>

                <button type="button" className="key op" onClick={() => applyOp("%")}>
                  <span className="key-icon">percent</span>
                </button>
                <button type="button" className="key util" onClick={clearEntry}>
                  CE
                </button>
                <button type="button" className="key stack-op" onClick={clearStack}>
                  CLR S
                </button>
                <button
                  type="button"
                  className="key util"
                  onClick={backspaceInput}
                  aria-label="Backspace"
                >
                  <span className="key-icon">backspace</span>
                </button>

                <button type="button" className="key" onClick={() => appendInput("7")}>
                  7
                </button>
                <button type="button" className="key" onClick={() => appendInput("8")}>
                  8
                </button>
                <button type="button" className="key" onClick={() => appendInput("9")}>
                  9
                </button>
                <button type="button" className="key op op-divide" onClick={() => applyOp("/")}>
                  <span className="key-icon key-rotate">percent</span>
                </button>

                <button type="button" className="key" onClick={() => appendInput("4")}>
                  4
                </button>
                <button type="button" className="key" onClick={() => appendInput("5")}>
                  5
                </button>
                <button type="button" className="key" onClick={() => appendInput("6")}>
                  6
                </button>
                <button type="button" className="key op" onClick={() => applyOp("*")}>
                  <span className="key-icon">close</span>
                </button>

                <button type="button" className="key" onClick={() => appendInput("1")}>
                  1
                </button>
                <button type="button" className="key" onClick={() => appendInput("2")}>
                  2
                </button>
                <button type="button" className="key" onClick={() => appendInput("3")}>
                  3
                </button>
                <button type="button" className="key op" onClick={() => applyOp("-")}>
                  <span className="key-icon">remove</span>
                </button>

                <button type="button" className="key util" onClick={() => appendInput(".")}>
                  .
                </button>
                <button type="button" className="key" onClick={() => appendInput("0")}>
                  0
                </button>
                <button type="button" className="key util" onClick={toggleSign}>
                  +/-
                </button>
                <button type="button" className="key op" onClick={() => applyOp("+")}>
                  <span className="key-icon">add</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </main>
      </div>
    </div>
  );
}

export default App;
