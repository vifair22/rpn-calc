import { render, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Keypad from "../src/components/Keypad";

describe("Keypad", () => {
  it("invokes callbacks for key presses", () => {
    const onPush = vi.fn();
    const onPop = vi.fn();
    const onSwap = vi.fn();
    const onOpenSettings = vi.fn();
    const onUnary = vi.fn();
    const onOp = vi.fn();
    const onClearEntry = vi.fn();
    const onClearStack = vi.fn();
    const onBackspace = vi.fn();
    const onAppend = vi.fn();
    const onToggleSign = vi.fn();

    const { getByText } = render(
      <Keypad
        onPush={onPush}
        onPop={onPop}
        onSwap={onSwap}
        onOpenSettings={onOpenSettings}
        onUnary={onUnary}
        onOp={onOp}
        onClearEntry={onClearEntry}
        onClearStack={onClearStack}
        onBackspace={onBackspace}
        onAppend={onAppend}
        onToggleSign={onToggleSign}
        activeKeys={new Set(["7", "Enter"])}
      />
    );

    fireEvent.click(getByText("Push"));
    fireEvent.click(getByText("7"));
    fireEvent.click(getByText("1/x"));
    fireEvent.click(getByText("y^x"));
    fireEvent.click(getByText("CE"));

    expect(onPush).toHaveBeenCalled();
    expect(onAppend).toHaveBeenCalledWith("7");
    expect(onUnary).toHaveBeenCalledWith("inv");
    expect(onOp).toHaveBeenCalledWith("pow");
    expect(onClearEntry).toHaveBeenCalled();
  });
});
