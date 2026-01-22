import { render, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import WindowBar from "../src/components/WindowBar";

describe("WindowBar", () => {
  it("handles drag and control actions", () => {
    const onDragStart = vi.fn();
    const onMinimize = vi.fn();
    const onClose = vi.fn();

    const { container, getByLabelText } = render(
      <WindowBar onDragStart={onDragStart} onMinimize={onMinimize} onClose={onClose} />
    );

    const bar = container.querySelector(".window-bar");
    fireEvent.mouseDown(bar!);
    expect(onDragStart).toHaveBeenCalledTimes(1);

    const controls = container.querySelector(".window-controls");
    fireEvent.mouseDown(controls!);
    expect(onDragStart).toHaveBeenCalledTimes(1);

    fireEvent.click(getByLabelText("Minimize"));
    fireEvent.click(getByLabelText("Close"));

    expect(onMinimize).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
