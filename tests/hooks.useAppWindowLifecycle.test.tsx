import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { useAppWindowLifecycle } from "../src/hooks/useAppWindowLifecycle";

const { getCurrentWindow } = vi.hoisted(() => ({
  getCurrentWindow: vi.fn(),
}));

vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow }));

class ImmediateImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_value: string) {
    if (this.onload) {
      this.onload();
    }
  }
}

describe("useAppWindowLifecycle", () => {
  beforeEach(() => {
    getCurrentWindow.mockReset();
    document.documentElement.removeAttribute("data-platform");
    Object.defineProperty(navigator, "userAgent", {
      value: "UnitTest",
      configurable: true,
    });
    Object.defineProperty(window, "Image", {
      value: ImmediateImage,
      configurable: true,
    });
  });

  it("sets platform data attribute for macOS", async () => {
    Object.defineProperty(navigator, "userAgent", {
      value: "Macintosh",
      configurable: true,
    });
    getCurrentWindow.mockReturnValue({ show: vi.fn(), close: vi.fn() });

    renderHook(() => useAppWindowLifecycle(true));

    await waitFor(() => {
      expect(document.documentElement.dataset.platform).toBe("macos");
    });
  });

  it("shows the window after splash is ready", async () => {
    const appWindow = { show: vi.fn(), close: vi.fn() };
    getCurrentWindow.mockReturnValue(appWindow);

    renderHook(() => useAppWindowLifecycle(true));

    await waitFor(() => {
      expect(appWindow.show).toHaveBeenCalled();
    });
  });
});
