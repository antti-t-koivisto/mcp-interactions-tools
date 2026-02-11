import { buildAppHtml } from '../../shared/html-builder.js';

const VERSION = '0.12.0';

const css = `
    .form-fields {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .field-group {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .field-label {
      font-size: 13px;
      font-weight: 500;
      color: var(--text);
    }

    .field-label .required {
      color: var(--danger);
      margin-left: 2px;
    }

    .field-input,
    .field-textarea,
    .field-select {
      padding: 8px 12px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg);
      color: var(--text);
      font-family: var(--font);
      font-size: 13px;
      width: 100%;
    }

    .field-textarea {
      min-height: 60px;
      resize: vertical;
    }

    .field-input:focus,
    .field-textarea:focus,
    .field-select:focus {
      outline: 2px solid var(--accent);
      outline-offset: -1px;
      border-color: var(--accent);
    }

    .field-input.invalid,
    .field-textarea.invalid,
    .field-select.invalid {
      border-color: var(--danger);
    }

    .field-error {
      font-size: 11px;
      color: var(--danger);
      min-height: 14px;
    }

    .checkbox-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .checkbox-row input[type="checkbox"] {
      width: 16px;
      height: 16px;
      accent-color: var(--accent);
    }
`;

const bodyHtml = `
  <div id="root">
    <div class="app-title" id="title">Loading...</div>
    <div class="form-fields" id="fields"></div>
    <div class="action-row">
      <button class="btn btn-primary" id="submitBtn" disabled>Submit</button>
    </div>
  </div>
`;

const appJs = `
    const titleEl = document.getElementById('title');
    const fieldsEl = document.getElementById('fields');
    const submitBtn = document.getElementById('submitBtn');

    let fieldElements = {};  // name -> input element
    let fieldErrors = {};    // name -> error element

    function render() {
      if (!toolArgs) return;
      titleEl.textContent = toolArgs.title || '';

      if (fieldsEl.children.length > 0) {
        // Already rendered — just validate
        validate();
        return;
      }

      // Build form fields
      const fields = toolArgs.fields || [];
      fieldElements = {};
      fieldErrors = {};

      fields.forEach((field) => {
        const group = document.createElement('div');
        group.className = 'field-group';

        // Label
        if (field.type !== 'checkbox') {
          const label = document.createElement('label');
          label.className = 'field-label';
          label.textContent = field.label;
          if (field.required) {
            const req = document.createElement('span');
            req.className = 'required';
            req.textContent = '*';
            label.appendChild(req);
          }
          group.appendChild(label);
        }

        // Input
        let input;
        const type = field.type || 'text';

        if (type === 'textarea') {
          input = document.createElement('textarea');
          input.className = 'field-textarea';
        } else if (type === 'select') {
          input = document.createElement('select');
          input.className = 'field-select';
          const defaultOpt = document.createElement('option');
          defaultOpt.value = '';
          defaultOpt.textContent = field.placeholder || 'Select...';
          defaultOpt.disabled = true;
          defaultOpt.selected = !field.defaultValue;
          input.appendChild(defaultOpt);
          (field.options || []).forEach((opt) => {
            const o = document.createElement('option');
            o.value = opt;
            o.textContent = opt;
            if (field.defaultValue === opt) o.selected = true;
            input.appendChild(o);
          });
        } else if (type === 'checkbox') {
          const row = document.createElement('div');
          row.className = 'checkbox-row';
          input = document.createElement('input');
          input.type = 'checkbox';
          if (field.defaultValue === true) input.checked = true;
          const cbLabel = document.createElement('label');
          cbLabel.className = 'field-label';
          cbLabel.textContent = field.label;
          row.appendChild(input);
          row.appendChild(cbLabel);
          group.appendChild(row);
        } else {
          input = document.createElement('input');
          input.className = 'field-input';
          input.type = type;
          if (field.placeholder) input.placeholder = field.placeholder;
          if (field.defaultValue !== undefined) input.value = String(field.defaultValue);
          if (field.min !== undefined) input.min = String(field.min);
          if (field.max !== undefined) input.max = String(field.max);
        }

        if (type !== 'checkbox') {
          group.appendChild(input);
        }

        // Error text
        const errorEl = document.createElement('div');
        errorEl.className = 'field-error';
        group.appendChild(errorEl);

        fieldsEl.appendChild(group);
        fieldElements[field.name] = input;
        fieldErrors[field.name] = errorEl;

        // Live validation on input
        input.addEventListener('input', () => validate());
        input.addEventListener('change', () => validate());
      });

      validate();
    }

    function validate() {
      if (!toolArgs || !toolArgs.fields) return;
      let allValid = true;

      toolArgs.fields.forEach((field) => {
        const input = fieldElements[field.name];
        const errorEl = fieldErrors[field.name];
        if (!input || !errorEl) return;

        const type = field.type || 'text';
        let value;
        if (type === 'checkbox') {
          value = input.checked;
        } else {
          value = input.value;
        }

        let error = '';

        if (field.required && type !== 'checkbox') {
          if (!value || (typeof value === 'string' && !value.trim())) {
            error = 'Required';
          }
        }

        if (!error && field.pattern && typeof value === 'string' && value) {
          try {
            const re = new RegExp(field.pattern);
            if (!re.test(value)) error = 'Invalid format';
          } catch (e) { /* ignore bad pattern */ }
        }

        if (!error && type === 'number' && value !== '') {
          const num = Number(value);
          if (isNaN(num)) error = 'Must be a number';
          if (!error && field.min !== undefined && num < field.min) error = 'Minimum: ' + field.min;
          if (!error && field.max !== undefined && num > field.max) error = 'Maximum: ' + field.max;
        }

        if (!error && type === 'email' && value) {
          if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value)) error = 'Invalid email';
        }

        errorEl.textContent = error;
        if (error) {
          allValid = false;
          if (type !== 'checkbox') input.classList.add('invalid');
        } else {
          if (type !== 'checkbox') input.classList.remove('invalid');
        }
      });

      submitBtn.disabled = submitted || !allValid;
    }

    submitBtn.addEventListener('click', async () => {
      if (submitted) return;

      const values = {};
      toolArgs.fields.forEach((field) => {
        const input = fieldElements[field.name];
        if (!input) return;
        const type = field.type || 'text';
        if (type === 'checkbox') {
          values[field.name] = input.checked;
        } else if (type === 'number') {
          values[field.name] = input.value !== '' ? Number(input.value) : '';
        } else {
          values[field.name] = input.value;
        }
      });

      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitted';
      // Disable all inputs
      Object.values(fieldElements).forEach((el) => { el.disabled = true; });
      statusEl.textContent = 'Form submitted';

      await submitResult(toolArgs.key, JSON.stringify(values));
    });
`;

export function buildFormInputHtml(): string {
  return buildAppHtml({
    appName: 'FormInput',
    version: VERSION,
    css,
    bodyHtml,
    appJs,
    submitToolName: '_submitFormInput',
  });
}
