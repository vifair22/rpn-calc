import { useEffect, useRef, useState } from "react";
import { Store } from "@tauri-apps/plugin-store";

export type Theme = "system" | "light" | "dark";

export function useSettingsStore() {
  const [fixedDecimals, setFixedDecimals] = useState<number | null>(null);
  const [theme, setTheme] = useState<Theme>("system");
  const settingsStoreRef = useRef<Store | null>(null);
  const settingsLoadedRef = useRef(false);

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

  return { fixedDecimals, setFixedDecimals, theme, setTheme };
}
