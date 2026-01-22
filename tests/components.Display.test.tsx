import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Display from "../src/components/Display";

describe("Display", () => {
  it("renders a placeholder when display is empty", () => {
    const { container } = render(
      <Display
        displayLabel="Entry"
        displayValue=""
        caretIndex={0}
        caretSteady={false}
        displayFontSize={2}
        error={null}
        displayValueRef={{ current: null }}
        onContextMenu={() => {}}
      />
    );

    const left = container.querySelector(".display-left");
    expect(left?.textContent).toBe("\u00a0");
  });

  it("applies error classes", () => {
    const { container } = render(
      <Display
        displayLabel="Error"
        displayValue="123"
        caretIndex={1}
        caretSteady={false}
        displayFontSize={2}
        error="boom"
        displayValueRef={{ current: null }}
        onContextMenu={() => {}}
      />
    );

    expect(container.querySelector(".display-label")?.className).toContain(
      "display-label-error"
    );
    expect(container.querySelector(".display-value")?.className).toContain("display-error");
  });
});
