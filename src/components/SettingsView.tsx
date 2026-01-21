import type { Theme } from "../hooks/useSettingsStore";

type SettingsViewProps = {
  releasesUrl: string;
  version: string;
  theme: Theme;
  setTheme: (value: Theme) => void;
  fixedDecimals: number | null;
  setFixedDecimals: (value: number | null) => void;
  onBack: () => void;
};

function SettingsView({
  releasesUrl,
  version,
  theme,
  setTheme,
  fixedDecimals,
  setFixedDecimals,
  onBack,
}: SettingsViewProps) {
  return (
    <section className="content settings-view">
      <div className="settings-header">
        <button type="button" className="key util settings-back" onClick={onBack}>
          <span className="key-icon">arrow_back</span>
          Back
        </button>
        <div className="settings-title">Settings</div>
      </div>
      <div className="settings-scroll">
        <div className="settings-body">
          <label className="settings-row">
            <span>Theme</span>
            <select
              value={theme}
              onChange={(event) => {
                const next = event.target.value as Theme;
                setTheme(next);
              }}
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label className="settings-row">
            <span>Fixed decimals</span>
            <select
              value={fixedDecimals === null ? "auto" : String(fixedDecimals)}
              onChange={(event) => {
                const next = event.target.value;
                setFixedDecimals(next === "auto" ? null : Number(next));
              }}
            >
              <option value="auto">Auto</option>
              <option value="0">0</option>
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5</option>
              <option value="6">6</option>
              <option value="7">7</option>
              <option value="8">8</option>
            </select>
          </label>
          <div className="settings-section">
            <div className="settings-section-title">Keyboard guide</div>
            <div className="settings-kb">
              <span className="settings-key">0-9</span>
              <span>Enter digits</span>
              <span className="settings-key">.</span>
              <span>Decimal point</span>
              <span className="settings-key">+</span>
              <span>Add</span>
              <span className="settings-key">-</span>
              <span>Subtract</span>
              <span className="settings-key">*</span>
              <span>Multiply</span>
              <span className="settings-key">/</span>
              <span>Divide</span>
              <span className="settings-key">%</span>
              <span>Modulo</span>
              <span className="settings-key">Enter</span>
              <span>Push</span>
              <span className="settings-key">Backspace</span>
              <span>Delete last digit</span>
              <span className="settings-key">Delete</span>
              <span>Clear entry (x2 clears stack)</span>
              <span className="settings-key">S</span>
              <span>Swap</span>
              <span className="settings-key">N</span>
              <span>Toggle sign</span>
            </div>
          </div>
        </div>
      </div>
      <div className="settings-credits">
        <span>c 2026 Vincent Fairfield</span>
        <a href={releasesUrl} target="_blank" rel="noreferrer">
          v{version}
        </a>
        <a href="https://git.airies.net/vifair22/rpn-calc" target="_blank" rel="noreferrer">
          GitLab
        </a>
      </div>
    </section>
  );
}

export default SettingsView;
