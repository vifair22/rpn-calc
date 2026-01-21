import type { MouseEventHandler } from "react";

type WindowBarProps = {
  onDragStart: MouseEventHandler<HTMLDivElement>;
  onMinimize: () => void;
  onClose: () => void;
};

function WindowBar({ onDragStart, onMinimize, onClose }: WindowBarProps) {
  return (
    <div className="window-bar" onMouseDown={onDragStart}>
      <div className="window-drag" data-tauri-drag-region>
        <span className="window-title">RPN Calc</span>
      </div>
      <div className="window-controls" onMouseDown={(event) => event.stopPropagation()}>
        <button type="button" onClick={onMinimize} aria-label="Minimize">
          <span className="window-icon">remove</span>
        </button>
        <button type="button" onClick={onClose} aria-label="Close">
          <span className="window-icon">close</span>
        </button>
      </div>
    </div>
  );
}

export default WindowBar;
