import { renderHook, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { useSettingsStore } from "../src/hooks/useSettingsStore";

const { load } = vi.hoisted(() => ({
  load: vi.fn(),
}));

vi.mock("@tauri-apps/plugin-store", () => ({
  Store: { load },
}));

async function flushPromises() {
  await Promise.resolve();
  await Promise.resolve();
}

describe("useSettingsStore", () => {
  beforeEach(() => {
    load.mockReset();
    document.documentElement.removeAttribute("data-theme");
  });

  it("loads settings and applies theme", async () => {
    vi.useFakeTimers();
    const store = {
      get: vi.fn(),
      set: vi.fn().mockResolvedValue(undefined),
      save: vi.fn().mockResolvedValue(undefined),
    };
    store.get.mockResolvedValueOnce(2).mockResolvedValueOnce("dark");
    load.mockResolvedValue(store);

    const { result } = renderHook(() => useSettingsStore());

    act(() => {
      vi.runAllTimers();
    });
    await act(async () => {
      await flushPromises();
    });

    expect(result.current.fixedDecimals).toBe(2);
    expect(result.current.theme).toBe("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    vi.useRealTimers();
  });

  it("saves updates after load", async () => {
    vi.useFakeTimers();
    const store = {
      get: vi.fn(),
      set: vi.fn().mockResolvedValue(undefined),
      save: vi.fn().mockResolvedValue(undefined),
    };
    store.get.mockResolvedValueOnce(null).mockResolvedValueOnce("system");
    load.mockResolvedValue(store);

    const { result } = renderHook(() => useSettingsStore());

    act(() => {
      vi.runAllTimers();
    });
    await act(async () => {
      await flushPromises();
    });

    await act(async () => {
      result.current.setTheme("light");
      result.current.setFixedDecimals(3);
      await flushPromises();
    });

    expect(store.set).toHaveBeenCalledWith("theme", "light");
    expect(store.set).toHaveBeenCalledWith("fixedDecimals", 3);
    expect(store.save).toHaveBeenCalled();
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    vi.useRealTimers();
  });
});
