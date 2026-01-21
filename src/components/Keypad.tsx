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
}: KeypadProps) {
  return (
    <div className="keypad">
      <button type="button" className="key stack-op" onClick={onPush}>
        Push
      </button>
      <button type="button" className="key stack-op" onClick={onPop}>
        Pop
      </button>
      <button type="button" className="key stack-op" onClick={onSwap}>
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

      <button type="button" className="key op" onClick={() => onOp("%")}>
        <span className="key-icon">percent</span>
      </button>
      <button type="button" className="key util" onClick={onClearEntry}>
        CE
      </button>
      <button type="button" className="key stack-op" onClick={onClearStack}>
        CLR S
      </button>
      <button type="button" className="key util" onClick={onBackspace} aria-label="Backspace">
        <span className="key-icon">backspace</span>
      </button>

      <button type="button" className="key" onClick={() => onAppend("7")}>
        7
      </button>
      <button type="button" className="key" onClick={() => onAppend("8")}>
        8
      </button>
      <button type="button" className="key" onClick={() => onAppend("9")}>
        9
      </button>
      <button type="button" className="key op op-divide" onClick={() => onOp("/")}>
        <span className="key-icon key-rotate">percent</span>
      </button>

      <button type="button" className="key" onClick={() => onAppend("4")}>
        4
      </button>
      <button type="button" className="key" onClick={() => onAppend("5")}>
        5
      </button>
      <button type="button" className="key" onClick={() => onAppend("6")}>
        6
      </button>
      <button type="button" className="key op" onClick={() => onOp("*")}>
        <span className="key-icon">close</span>
      </button>

      <button type="button" className="key" onClick={() => onAppend("1")}>
        1
      </button>
      <button type="button" className="key" onClick={() => onAppend("2")}>
        2
      </button>
      <button type="button" className="key" onClick={() => onAppend("3")}>
        3
      </button>
      <button type="button" className="key op" onClick={() => onOp("-")}>
        <span className="key-icon">remove</span>
      </button>

      <button type="button" className="key util" onClick={() => onAppend(".")}>
        .
      </button>
      <button type="button" className="key" onClick={() => onAppend("0")}>
        0
      </button>
      <button type="button" className="key util" onClick={onToggleSign}>
        +/-
      </button>
      <button type="button" className="key op" onClick={() => onOp("+")}>
        <span className="key-icon">add</span>
      </button>
    </div>
  );
}

export default Keypad;
