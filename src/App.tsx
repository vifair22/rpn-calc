import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./App.css";

function App() {
  const [stack, setStack] = useState<number[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const { key } = event;

      if (key >= "0" && key <= "9") {
        event.preventDefault();
        appendInput(key);
        return;
      }

      if (key === ".") {
        event.preventDefault();
        appendInput(".");
        return;
      }

      if (key === "-") {
        event.preventDefault();
        if (inputValue.length === 0) {
          appendInput("-");
        } else {
          applyOp("-");
        }
        return;
      }

      if (key === "+" || key === "*" || key === "/") {
        event.preventDefault();
        applyOp(key);
        return;
      }

      if (key === "Enter") {
        event.preventDefault();
        pushValue();
        return;
      }

      if (key === "Backspace") {
        event.preventDefault();
        backspaceInput();
        return;
      }

      if (key === "Escape") {
        event.preventDefault();
        clearEntry();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [appendInput, applyOp, backspaceInput, clearEntry, inputValue, pushValue]);

  function appendInput(next: string) {
    setInputValue((current) => {
      if (next === "." && current.includes(".")) {
        return current;
      }
      if (next === "-" && current.length > 0) {
        return current;
      }
      return `${current}${next}`;
    });
  }

  function backspaceInput() {
    setInputValue((current) => current.slice(0, -1));
  }

  function clearEntry() {
    setInputValue("");
  }

  async function pushValue() {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      return;
    }
    try {
      const nextStack = await invoke<number[]>("push", { value: trimmed });
      setStack(nextStack);
      setInputValue("");
      setError(null);
    } catch (err) {
      setError(String(err));
    }
  }

  async function applyOp(op: string) {
    try {
      const nextStack = await invoke<number[]>("apply", { op });
      setStack(nextStack);
      setError(null);
    } catch (err) {
      setError(String(err));
    }
  }

  async function popValue() {
    try {
      const nextStack = await invoke<number[]>("pop");
      setStack(nextStack);
      setError(null);
    } catch (err) {
      setError(String(err));
    }
  }

  async function clearStack() {
    try {
      const nextStack = await invoke<number[]>("clear");
      setStack(nextStack);
      setError(null);
    } catch (err) {
      setError(String(err));
    }
  }

  return (
    <main className="container">
      <header className="title">
        <h1>RPN Calculator</h1>
        <p>All math is executed in Rust. The UI only renders the stack.</p>
      </header>

      <section className="panel">
        <div className="stack">
          <div className="stack-header">Stack (top at the top)</div>
          {stack.length === 0 ? (
            <div className="stack-empty">Stack is empty.</div>
          ) : (
            <div className="stack-list">
              {[...stack].reverse().map((value, index) => (
                <div className="stack-item" key={`${value}-${index}`}>
                  {value}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="calculator">
          <div className="display">
            <div className="display-label">Entry</div>
            <div className="display-value">{inputValue || "0"}</div>
          </div>

          <div className="keypad">
            <button type="button" className="key" onClick={clearEntry}>
              CE
            </button>
            <button type="button" className="key" onClick={backspaceInput}>
              Back
            </button>
            <button type="button" className="key" onClick={popValue}>
              Pop
            </button>
            <button type="button" className="key op" onClick={() => applyOp("/")}>
              /
            </button>

            <button type="button" className="key" onClick={() => appendInput("7")}>
              7
            </button>
            <button type="button" className="key" onClick={() => appendInput("8")}>
              8
            </button>
            <button type="button" className="key" onClick={() => appendInput("9")}>
              9
            </button>
            <button type="button" className="key op" onClick={() => applyOp("*")}>
              *
            </button>

            <button type="button" className="key" onClick={() => appendInput("4")}>
              4
            </button>
            <button type="button" className="key" onClick={() => appendInput("5")}>
              5
            </button>
            <button type="button" className="key" onClick={() => appendInput("6")}>
              6
            </button>
            <button type="button" className="key op" onClick={() => applyOp("-")}>
              -
            </button>

            <button type="button" className="key" onClick={() => appendInput("1")}>
              1
            </button>
            <button type="button" className="key" onClick={() => appendInput("2")}>
              2
            </button>
            <button type="button" className="key" onClick={() => appendInput("3")}>
              3
            </button>
            <button type="button" className="key op" onClick={() => applyOp("+")}>
              +
            </button>

            <button type="button" className="key wide" onClick={() => appendInput("0")}>
              0
            </button>
            <button type="button" className="key" onClick={() => appendInput(".")}>
              .
            </button>
            <button type="button" className="key enter" onClick={pushValue}>
              Enter
            </button>
          </div>

          <div className="stack-actions">
            <button type="button" onClick={clearStack}>
              Clear Stack
            </button>
          </div>
        </div>

        {error ? <div className="error">{error}</div> : null}
      </section>
    </main>
  );
}

export default App;
