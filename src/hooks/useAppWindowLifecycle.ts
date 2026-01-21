import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";

export function useAppWindowLifecycle(isDev: boolean) {
  const appWindow = getCurrentWindow();
  const [fontsReady, setFontsReady] = useState(false);
  const [showContent, setShowContent] = useState(false);
  const [splashReady, setSplashReady] = useState(false);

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

  return { appWindow, fontsReady, showContent };
}
