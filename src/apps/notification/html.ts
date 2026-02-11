import { buildAppHtml } from '../../shared/html-builder.js';

const VERSION = '0.12.0';

const css = `
    .notif-card {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 12px 16px;
      border-radius: var(--radius);
      border: 1px solid var(--border);
    }

    .notif-card.type-success { border-color: var(--success); background: color-mix(in srgb, var(--success) 6%, var(--bg)); }
    .notif-card.type-error { border-color: var(--danger); background: color-mix(in srgb, var(--danger) 6%, var(--bg)); }
    .notif-card.type-warning { border-color: var(--warning); background: color-mix(in srgb, var(--warning) 6%, var(--bg)); }
    .notif-card.type-info { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 6%, var(--bg)); }
    .notif-card.type-progress { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 6%, var(--bg)); }

    .notif-icon {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      font-size: 14px;
      font-weight: 700;
      color: white;
    }

    .notif-icon.success { background: var(--success); }
    .notif-icon.error { background: var(--danger); }
    .notif-icon.warning { background: var(--warning); }
    .notif-icon.info { background: var(--accent); }
    .notif-icon.progress { background: var(--accent); }

    .notif-body { flex: 1; min-width: 0; }

    .notif-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--text);
      margin-bottom: 2px;
    }

    .notif-message {
      font-size: 13px;
      color: var(--text-secondary);
      line-height: 1.4;
    }

    .progress-bar-wrap {
      margin-top: 8px;
      height: 6px;
      background: var(--border);
      border-radius: 3px;
      overflow: hidden;
    }

    .progress-bar-fill {
      height: 100%;
      background: var(--accent);
      border-radius: 3px;
      transition: width 0.3s ease;
    }

    .progress-text {
      font-size: 11px;
      color: var(--text-secondary);
      margin-top: 4px;
      text-align: right;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .spinner-icon::after {
      content: '';
      display: block;
      width: 14px;
      height: 14px;
      border: 2px solid white;
      border-top-color: transparent;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
`;

const bodyHtml = `
  <div id="root">
    <div class="notif-card type-info" id="card">
      <div class="notif-icon info" id="icon">i</div>
      <div class="notif-body">
        <div class="notif-title" id="title">Loading...</div>
        <div class="notif-message" id="message"></div>
        <div class="progress-bar-wrap hidden" id="progressWrap">
          <div class="progress-bar-fill" id="progressFill" style="width: 0%"></div>
        </div>
        <div class="progress-text hidden" id="progressText"></div>
      </div>
    </div>
    <div class="action-row hidden" id="actionRow">
      <button class="btn btn-primary" id="actionBtn">Action</button>
    </div>
  </div>
`;

const appJs = `
    const card = document.getElementById('card');
    const iconEl = document.getElementById('icon');
    const titleEl = document.getElementById('title');
    const messageEl = document.getElementById('message');
    const progressWrap = document.getElementById('progressWrap');
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');
    const actionRow = document.getElementById('actionRow');
    const actionBtn = document.getElementById('actionBtn');

    const iconMap = {
      success: '\\u2713',
      error: '\\u2718',
      warning: '!',
      info: 'i',
      progress: '',
    };

    function render() {
      if (!toolArgs) return;
      const type = toolArgs.type || 'info';

      card.className = 'notif-card type-' + type;
      iconEl.className = 'notif-icon ' + type + (type === 'progress' ? ' spinner-icon' : '');
      iconEl.textContent = type === 'progress' ? '' : (iconMap[type] || 'i');

      titleEl.textContent = toolArgs.title || '';
      messageEl.textContent = toolArgs.message || '';

      if (type === 'progress' && toolArgs.progress !== undefined) {
        progressWrap.classList.remove('hidden');
        progressText.classList.remove('hidden');
        progressFill.style.width = Math.min(100, Math.max(0, toolArgs.progress)) + '%';
        progressText.textContent = Math.round(toolArgs.progress) + '%';
      } else {
        progressWrap.classList.add('hidden');
        progressText.classList.add('hidden');
      }

      if (toolArgs.actionLabel) {
        actionRow.classList.remove('hidden');
        actionBtn.textContent = toolArgs.actionLabel;
      } else {
        actionRow.classList.add('hidden');
      }
    }

    actionBtn.addEventListener('click', async () => {
      if (submitted) return;
      actionBtn.disabled = true;
      actionBtn.textContent = 'Done';
      statusEl.textContent = 'Action taken';
      await submitResult(toolArgs.key, JSON.stringify({ action: 'clicked' }));
    });
`;

export function buildNotificationHtml(): string {
  return buildAppHtml({
    appName: 'Notification',
    version: VERSION,
    css,
    bodyHtml,
    appJs,
    submitToolName: '_submitNotificationAction',
  });
}
