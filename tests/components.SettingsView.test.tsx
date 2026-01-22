import { render, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SettingsView from "../src/components/SettingsView";

describe("SettingsView", () => {
  it("updates theme and fixed decimals", () => {
    const setTheme = vi.fn();
    const setFixedDecimals = vi.fn();

    const { getByText } = render(
      <SettingsView
        releasesUrl="https://example.com"
        version="1.0.0"
        theme="system"
        setTheme={setTheme}
        fixedDecimals={null}
        setFixedDecimals={setFixedDecimals}
        onBack={() => {}}
      />
    );

    const themeLabel = getByText("Theme").closest("label");
    const themeSelect = themeLabel?.querySelector("select");
    fireEvent.change(themeSelect!, { target: { value: "dark" } });

    const decimalsLabel = getByText("Fixed decimals").closest("label");
    const decimalsSelect = decimalsLabel?.querySelector("select");
    fireEvent.change(decimalsSelect!, { target: { value: "3" } });
    fireEvent.change(decimalsSelect!, { target: { value: "auto" } });

    expect(setTheme).toHaveBeenCalledWith("dark");
    expect(setFixedDecimals).toHaveBeenCalledWith(3);
    expect(setFixedDecimals).toHaveBeenCalledWith(null);
  });
});
