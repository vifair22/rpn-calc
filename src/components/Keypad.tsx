type KeypadProps = {
  onPush: () => void;
  onPop: () => void;
  onSwap: () => void;
  onOpenSettings: () => void;
  onUnary: (op: string) => void;
  onOp: (op: string) => void;
  onClearEntry: () => void;
  onClearStack: () => void;
  onBackspace: () => void;
  onAppend: (value: string) => void;
  onToggleSign: () => void;
  activeKeys?: Set<string>;
};

function Keypad({
  onPush,
  onPop,
  onSwap,
  onOpenSettings,
  onUnary,
  onOp,
  onClearEntry,
  onClearStack,
  onBackspace,
  onAppend,
  onToggleSign,
  activeKeys,
}: KeypadProps) {
  const isActive = (key: string) => activeKeys?.has(key) ?? false;

  return (
    <div className="keypad">
      <button
        type="button"
        className={`key stack-op${isActive("Enter") ? " is-pressed" : ""}`}
        onClick={onPush}
      >
        Push
      </button>
      <button type="button" className="key stack-op" onClick={onPop}>
        Pop
      </button>
      <button
        type="button"
        className={`key stack-op${isActive("s") ? " is-pressed" : ""}`}
        onClick={onSwap}
      >
        Swap
      </button>
      <button type="button" className="key util" onClick={onOpenSettings} aria-label="Settings">
        <span className="key-icon">settings</span>
      </button>

      <button type="button" className="key op" onClick={() => onUnary("inv")}>
        1/x
      </button>
      <button type="button" className="key op" onClick={() => onUnary("sqr")}>
        x^2
      </button>
      <button type="button" className="key op" onClick={() => onUnary("sqrt")}>
        sqrt
      </button>
      <button type="button" className="key op" onClick={() => onOp("pow")}>
        y^x
      </button>

      <button
        type="button"
        className={`key op${isActive("%") ? " is-pressed" : ""}`}
        onClick={() => onOp("%")}
      >
        <span className="key-icon">percent</span>
      </button>
      <button
        type="button"
        className={`key util${isActive("Delete") ? " is-pressed" : ""}`}
        onClick={onClearEntry}
      >
        CE
      </button>
      <button type="button" className="key stack-op" onClick={onClearStack}>
        CLR S
      </button>
      <button
        type="button"
        className={`key util${isActive("Backspace") ? " is-pressed" : ""}`}
        onClick={onBackspace}
        aria-label="Backspace"
      >
        <span className="key-icon">backspace</span>
      </button>

      <button
        type="button"
        className={`key${isActive("7") ? " is-pressed" : ""}`}
        onClick={() => onAppend("7")}
      >
        7
      </button>
      <button
        type="button"
        className={`key${isActive("8") ? " is-pressed" : ""}`}
        onClick={() => onAppend("8")}
      >
        8
      </button>
      <button
        type="button"
        className={`key${isActive("9") ? " is-pressed" : ""}`}
        onClick={() => onAppend("9")}
      >
        9
      </button>
      <button
        type="button"
        className={`key op op-divide${isActive("/") ? " is-pressed" : ""}`}
        onClick={() => onOp("/")}
      >
        <span className="key-icon key-rotate">percent</span>
      </button>

      <button
        type="button"
        className={`key${isActive("4") ? " is-pressed" : ""}`}
        onClick={() => onAppend("4")}
      >
        4
      </button>
      <button
        type="button"
        className={`key${isActive("5") ? " is-pressed" : ""}`}
        onClick={() => onAppend("5")}
      >
        5
      </button>
      <button
        type="button"
        className={`key${isActive("6") ? " is-pressed" : ""}`}
        onClick={() => onAppend("6")}
      >
        6
      </button>
      <button
        type="button"
        className={`key op${isActive("*") ? " is-pressed" : ""}`}
        onClick={() => onOp("*")}
      >
        <span className="key-icon">close</span>
      </button>

      <button
        type="button"
        className={`key${isActive("1") ? " is-pressed" : ""}`}
        onClick={() => onAppend("1")}
      >
        1
      </button>
      <button
        type="button"
        className={`key${isActive("2") ? " is-pressed" : ""}`}
        onClick={() => onAppend("2")}
      >
        2
      </button>
      <button
        type="button"
        className={`key${isActive("3") ? " is-pressed" : ""}`}
        onClick={() => onAppend("3")}
      >
        3
      </button>
      <button
        type="button"
        className={`key op${isActive("-") ? " is-pressed" : ""}`}
        onClick={() => onOp("-")}
      >
        <span className="key-icon">remove</span>
      </button>

      <button
        type="button"
        className={`key util${isActive(".") ? " is-pressed" : ""}`}
        onClick={() => onAppend(".")}
      >
        .
      </button>
      <button
        type="button"
        className={`key${isActive("0") ? " is-pressed" : ""}`}
        onClick={() => onAppend("0")}
      >
        0
      </button>
      <button
        type="button"
        className={`key util${isActive("n") ? " is-pressed" : ""}`}
        onClick={onToggleSign}
      >
        +/-
      </button>
      <button
        type="button"
        className={`key op${isActive("+") ? " is-pressed" : ""}`}
        onClick={() => onOp("+")}
      >
        <span className="key-icon">add</span>
      </button>
    </div>
  );
}

export default Keypad;
