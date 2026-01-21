import type { MouseEvent, RefObject } from "react";

type StackBoxProps = {
  stack: string[];
  formatStackValue: (value: string) => string;
  stackBoxRef: RefObject<HTMLDivElement | null>;
  onContextMenu: (event: MouseEvent<HTMLDivElement>) => void;
};

function StackBox({ stack, formatStackValue, stackBoxRef, onContextMenu }: StackBoxProps) {
  return (
    <div className="stack-box" ref={stackBoxRef} onContextMenu={onContextMenu}>
      {stack.length === 0 ? (
        <div className="stack-empty">Stack is empty.</div>
      ) : (
        <div className="stack-lines">
          {stack.map((value, index) => (
            <div className="stack-line" key={`${value}-${index}`}>
              {formatStackValue(value)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default StackBox;
