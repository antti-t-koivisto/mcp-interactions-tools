import { buildAppHtml } from '../../shared/html-builder.js';

const VERSION = '0.12.0';

const css = `
    .confirm-card {
      border-left: 4px solid var(--accent);
      padding: 12px 16px;
      border-radius: 0 var(--radius) var(--radius) 0;
      background: color-mix(in srgb, var(--accent) 5%, var(--bg));
    }

    .confirm-card.severity-warning {
      border-left-color: var(--warning);
      background: color-mix(in srgb, var(--warning) 5%, var(--bg));
    }

    .confirm-card.severity-danger {
      border-left-color: var(--danger);
      background: color-mix(in srgb, var(--danger) 5%, var(--bg));
    }

    .confirm-icon {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-right: 8px;
      flex-shrink: 0;
      font-size: 14px;
      font-weight: 700;
      color: white;
      vertical-align: middle;
    }

    .confirm-icon.info { background: var(--accent); }
    .confirm-icon.warning { background: var(--warning); }
    .confirm-icon.danger { background: var(--danger); }

    .confirm-title-row {
      display: flex;
      align-items: center;
      margin-bottom: 8px;
    }

    .confirm-title {
      font-size: 14px;
      font-weight: 600;
    }

    .confirm-message {
      font-size: 13px;
      color: var(--text);
      line-height: 1.5;
      margin-bottom: 4px;
    }

    .confirm-details {
      margin-top: 8px;
    }

    .confirm-details summary {
      font-size: 12px;
      color: var(--text-secondary);
      cursor: pointer;
      user-select: none;
    }

    .confirm-details-content {
      margin-top: 6px;
      padding: 8px 12px;
      font-size: 12px;
      color: var(--text-secondary);
      background: color-mix(in srgb, var(--border) 30%, var(--bg));
      border-radius: var(--radius);
      white-space: pre-wrap;
    }

    .confirm-actions {
      display: flex;
      gap: 8px;
      margin-top: 12px;
    }
`;

const bodyHtml = `
  <div id="root">
    <div class="confirm-card" id="card">
      <div class="confirm-title-row">
        <span class="confirm-icon info" id="icon">i</span>
        <span class="confirm-title" id="title">Loading...</span>
      </div>
      <div class="confirm-message" id="message"></div>
      <div class="confirm-details hidden" id="detailsWrap">
        <details>
          <summary>Show details</summary>
          <div class="confirm-details-content" id="details"></div>
        </details>
      </div>
    </div>
    <div class="confirm-actions" id="actions">
      <button class="btn btn-outline" id="cancelBtn">Reject</button>
      <button class="btn btn-primary" id="approveBtn">Approve</button>
    </div>
  </div>
`;

const appJs = `
    const card = document.getElementById('card');
    const icon = document.getElementById('icon');
    const titleEl = document.getElementById('title');
    const messageEl = document.getElementById('message');
    const detailsWrap = document.getElementById('detailsWrap');
    const detailsEl = document.getElementById('details');
    const cancelBtn = document.getElementById('cancelBtn');
    const approveBtn = document.getElementById('approveBtn');

    const iconMap = { info: 'i', warning: '!', danger: '\\u2718' };

    function render() {
      if (!toolArgs) return;
      const { title, message, details, severity, confirmLabel, cancelLabel } = toolArgs;
      const sev = severity || 'info';

      titleEl.textContent = title || '';
      messageEl.textContent = message || '';

      card.className = 'confirm-card' + (sev !== 'info' ? ' severity-' + sev : '');
      icon.className = 'confirm-icon ' + sev;
      icon.textContent = iconMap[sev] || 'i';

      if (sev === 'danger') {
        approveBtn.className = 'btn btn-danger';
      } else if (sev === 'warning') {
        approveBtn.className = 'btn btn-warning';
      } else {
        approveBtn.className = 'btn btn-primary';
      }

      if (details) {
        detailsWrap.classList.remove('hidden');
        detailsEl.textContent = details;
      } else {
        detailsWrap.classList.add('hidden');
      }

      if (confirmLabel) approveBtn.textContent = confirmLabel;
      if (cancelLabel) cancelBtn.textContent = cancelLabel;
    }

    async function respond(approved) {
      if (submitted) return;
      approveBtn.disabled = true;
      cancelBtn.disabled = true;
      statusEl.textContent = approved ? 'Approved' : 'Rejected';
      await submitResult(toolArgs.key, JSON.stringify({ approved: approved }));
    }

    approveBtn.addEventListener('click', () => respond(true));
    cancelBtn.addEventListener('click', () => respond(false));
`;

export function buildConfirmationHtml(): string {
  return buildAppHtml({
    appName: 'Confirmation',
    version: VERSION,
    css,
    bodyHtml,
    appJs,
    submitToolName: '_submitConfirmation',
  });
}
