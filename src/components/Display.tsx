import type { MouseEvent, RefObject } from "react";

type DisplayProps = {
  displayLabel: string;
  displayValue: string;
  caretIndex: number;
  caretSteady: boolean;
  displayFontSize: number;
  error: string | null;
  displayValueRef: RefObject<HTMLDivElement | null>;
  onContextMenu: (event: MouseEvent<HTMLDivElement>) => void;
};

function Display({
  displayLabel,
  displayValue,
  caretIndex,
  caretSteady,
  displayFontSize,
  error,
  displayValueRef,
  onContextMenu,
}: DisplayProps) {
  return (
    <div className="display">
      <div className={`display-label${error ? " display-label-error" : ""}`}>
        {displayLabel}
      </div>
      <div
        className={`display-value${error ? " display-error" : ""}`}
        ref={displayValueRef}
        style={{ fontSize: `${displayFontSize}rem` }}
        onContextMenu={onContextMenu}
      >
        <span className={`display-left${caretSteady ? " caret-steady" : ""}`}>
          {displayValue.slice(0, caretIndex) || "\u00a0"}
        </span>
        <span className="display-right">{displayValue.slice(caretIndex)}</span>
      </div>
    </div>
  );
}

export default Display;
