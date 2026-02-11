import { buildAppHtml } from '../../shared/html-builder.js';

const VERSION = '0.12.0';

const css = `
    .options {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .option-btn {
      display: flex;
      align-items: center;
      width: 100%;
      padding: 8px 12px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg);
      color: var(--text);
      font-family: var(--font);
      font-size: 13px;
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
      text-align: left;
    }

    .option-btn:hover {
      border-color: var(--accent);
      background: color-mix(in srgb, var(--accent) 8%, var(--bg));
    }

    .option-btn:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }

    .option-btn.selected {
      border-color: var(--accent);
      background: color-mix(in srgb, var(--accent) 12%, var(--bg));
      font-weight: 600;
    }

    .option-btn .check {
      width: 18px;
      height: 18px;
      border: 2px solid var(--border);
      border-radius: 50%;
      margin-right: 10px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: border-color 0.15s, background 0.15s;
    }

    .option-btn.selected .check {
      border-color: var(--accent);
      background: var(--accent);
    }

    .option-btn.selected .check::after {
      content: '';
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: white;
    }

    /* Checkbox variant for multiselect */
    [data-multiselect="true"] .option-btn .check {
      border-radius: 3px;
    }

    [data-multiselect="true"] .option-btn.selected .check::after {
      content: '';
      width: 8px;
      height: 5px;
      border-radius: 0;
      background: transparent;
      border-left: 2px solid white;
      border-bottom: 2px solid white;
      transform: rotate(-45deg) translate(1px, -1px);
    }

    .custom-input-row {
      display: none;
      gap: 6px;
      margin-top: 6px;
    }

    .custom-input-row.visible {
      display: flex;
    }

    .custom-input {
      flex: 1;
      padding: 8px 12px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg);
      color: var(--text);
      font-family: var(--font);
      font-size: 13px;
    }

    .custom-input:focus {
      outline: 2px solid var(--accent);
      outline-offset: -1px;
      border-color: var(--accent);
    }
`;

const bodyHtml = `
  <div id="root">
    <div class="app-title" id="question">Loading...</div>
    <div class="options" id="options"></div>
    <div class="custom-input-row" id="customRow">
      <input class="custom-input" id="customInput" type="text" placeholder="Type a custom value..." />
      <button class="btn btn-primary" id="customSubmit">Submit</button>
    </div>
    <div class="action-row" id="confirmRow">
      <button class="btn btn-primary" id="confirmBtn" disabled>Confirm</button>
    </div>
  </div>
`;

const appJs = `
    let selectedValue = null;
    let selectedValues = new Set();
    let confirmed = false;

    const questionEl = document.getElementById('question');
    const optionsEl = document.getElementById('options');
    const customRow = document.getElementById('customRow');
    const customInput = document.getElementById('customInput');
    const customSubmit = document.getElementById('customSubmit');
    const confirmRow = document.getElementById('confirmRow');
    const confirmBtn = document.getElementById('confirmBtn');

    function isMultiSelect() {
      return toolArgs && toolArgs.multiSelect === true;
    }

    function render() {
      if (!toolArgs) return;
      const { question, options, allowCustom } = toolArgs;
      const multi = isMultiSelect();

      document.documentElement.setAttribute('data-multiselect', multi ? 'true' : 'false');

      questionEl.textContent = question;
      optionsEl.innerHTML = '';

      options.forEach((opt) => {
        const isSelected = multi ? selectedValues.has(opt) : selectedValue === opt;
        const btn = document.createElement('button');
        btn.className = 'option-btn' + (isSelected ? ' selected' : '');
        btn.innerHTML = '<span class="check"></span>' + escapeHtml(opt);
        btn.addEventListener('click', () => selectOption(opt));
        if (confirmed) btn.disabled = true;
        optionsEl.appendChild(btn);
      });

      if (allowCustom && !confirmed && !multi) {
        const otherBtn = document.createElement('button');
        otherBtn.className = 'option-btn' + (selectedValue === '__custom__' ? ' selected' : '');
        otherBtn.innerHTML = '<span class="check"></span>Other...';
        otherBtn.addEventListener('click', () => {
          selectedValue = '__custom__';
          render();
          customInput.focus();
        });
        optionsEl.appendChild(otherBtn);
        customRow.className = selectedValue === '__custom__' ? 'custom-input-row visible' : 'custom-input-row';
      } else {
        customRow.className = 'custom-input-row';
      }

      if (!confirmed) {
        if (multi) {
          confirmBtn.disabled = selectedValues.size === 0;
        } else {
          confirmBtn.disabled = !selectedValue || (selectedValue === '__custom__' && !customInput.value.trim());
        }
      } else {
        confirmBtn.disabled = true;
      }
    }

    function selectOption(value) {
      if (confirmed) return;

      if (isMultiSelect()) {
        if (selectedValues.has(value)) {
          selectedValues.delete(value);
        } else {
          selectedValues.add(value);
        }
      } else {
        selectedValue = value;
      }
      render();
    }

    async function confirmSelection() {
      if (!toolArgs) return;

      const multi = isMultiSelect();
      let value;

      if (multi) {
        if (selectedValues.size === 0) return;
        value = JSON.stringify(Array.from(selectedValues));
      } else {
        value = selectedValue === '__custom__' ? customInput.value.trim() : selectedValue;
        if (!value) return;
      }

      confirmed = true;
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Confirmed';

      if (multi) {
        statusEl.textContent = 'Selected: ' + Array.from(selectedValues).join(', ');
      } else {
        statusEl.textContent = 'Selection: ' + value;
      }
      render();

      await submitResult(toolArgs.key, value);
    }

    confirmBtn.addEventListener('click', confirmSelection);

    customSubmit.addEventListener('click', () => {
      const val = customInput.value.trim();
      if (val) confirmSelection();
    });

    customInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = customInput.value.trim();
        if (val) confirmSelection();
      }
    });

    customInput.addEventListener('input', () => render());
`;

export function buildOptionPickerHtml(): string {
  return buildAppHtml({
    appName: 'OptionPicker',
    version: VERSION,
    css,
    bodyHtml,
    appJs,
    submitToolName: '_submitSelection',
  });
}
