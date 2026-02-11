import { buildAppHtml } from '../../shared/html-builder.js';

const VERSION = '0.12.0';

const css = `
    .rank-list {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-top: 4px;
    }

    .rank-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg);
      cursor: grab;
      user-select: none;
      transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
    }

    .rank-item:active { cursor: grabbing; }

    .rank-item.dragging {
      opacity: 0.5;
      border-color: var(--accent);
    }

    .rank-item.drag-over {
      border-color: var(--accent);
      box-shadow: 0 -2px 0 0 var(--accent);
    }

    .rank-item.drag-over-below {
      box-shadow: 0 2px 0 0 var(--accent);
    }

    .rank-num {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: color-mix(in srgb, var(--accent) 15%, var(--bg));
      color: var(--accent);
      font-size: 11px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .rank-handle {
      color: var(--text-secondary);
      font-size: 14px;
      flex-shrink: 0;
      cursor: grab;
    }

    .rank-text {
      flex: 1;
      font-size: 13px;
      color: var(--text);
    }

    .rank-arrows {
      display: flex;
      flex-direction: column;
      gap: 0;
      flex-shrink: 0;
    }

    .arrow-btn {
      width: 22px;
      height: 16px;
      border: none;
      background: none;
      color: var(--text-secondary);
      cursor: pointer;
      font-size: 10px;
      line-height: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 2px;
      padding: 0;
    }

    .arrow-btn:hover { background: color-mix(in srgb, var(--accent) 12%, var(--bg)); color: var(--accent); }
    .arrow-btn:disabled { opacity: 0.3; cursor: default; }
    .arrow-btn:disabled:hover { background: none; color: var(--text-secondary); }
`;

const bodyHtml = `
  <div id="root">
    <div class="app-title" id="title">Loading...</div>
    <div class="rank-list" id="rankList"></div>
    <div class="action-row">
      <button class="btn btn-primary" id="confirmBtn" disabled>Confirm</button>
    </div>
  </div>
`;

const appJs = `
    const titleEl = document.getElementById('title');
    const listEl = document.getElementById('rankList');
    const confirmBtn = document.getElementById('confirmBtn');

    let items = [];
    let dragIdx = null;

    function render() {
      if (!toolArgs) return;
      titleEl.textContent = toolArgs.title || '';

      // Initialize items on first render
      if (items.length === 0 && toolArgs.items) {
        items = [...toolArgs.items];
      }

      confirmBtn.disabled = submitted || items.length === 0;

      listEl.innerHTML = '';
      items.forEach((item, idx) => {
        const el = document.createElement('div');
        el.className = 'rank-item';
        el.draggable = !submitted;
        el.dataset.idx = idx;

        // Number badge
        const num = document.createElement('span');
        num.className = 'rank-num';
        num.textContent = String(idx + 1);
        el.appendChild(num);

        // Drag handle
        const handle = document.createElement('span');
        handle.className = 'rank-handle';
        handle.textContent = '\\u2630';
        el.appendChild(handle);

        // Text
        const text = document.createElement('span');
        text.className = 'rank-text';
        text.textContent = item;
        el.appendChild(text);

        // Arrow buttons (accessibility fallback)
        if (!submitted) {
          const arrows = document.createElement('div');
          arrows.className = 'rank-arrows';

          const upBtn = document.createElement('button');
          upBtn.className = 'arrow-btn';
          upBtn.textContent = '\\u25B2';
          upBtn.disabled = idx === 0;
          upBtn.addEventListener('click', (e) => { e.stopPropagation(); moveItem(idx, idx - 1); });

          const downBtn = document.createElement('button');
          downBtn.className = 'arrow-btn';
          downBtn.textContent = '\\u25BC';
          downBtn.disabled = idx === items.length - 1;
          downBtn.addEventListener('click', (e) => { e.stopPropagation(); moveItem(idx, idx + 1); });

          arrows.appendChild(upBtn);
          arrows.appendChild(downBtn);
          el.appendChild(arrows);
        }

        // Drag events
        el.addEventListener('dragstart', (e) => {
          dragIdx = idx;
          el.classList.add('dragging');
          e.dataTransfer.effectAllowed = 'move';
        });

        el.addEventListener('dragend', () => {
          dragIdx = null;
          el.classList.remove('dragging');
          // Clear all drag-over classes
          listEl.querySelectorAll('.drag-over, .drag-over-below').forEach(
            (el) => { el.classList.remove('drag-over', 'drag-over-below'); }
          );
        });

        el.addEventListener('dragover', (e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragIdx === null || dragIdx === idx) return;
          const rect = el.getBoundingClientRect();
          const midY = rect.top + rect.height / 2;
          if (e.clientY < midY) {
            el.classList.add('drag-over');
            el.classList.remove('drag-over-below');
          } else {
            el.classList.add('drag-over-below');
            el.classList.remove('drag-over');
          }
        });

        el.addEventListener('dragleave', () => {
          el.classList.remove('drag-over', 'drag-over-below');
        });

        el.addEventListener('drop', (e) => {
          e.preventDefault();
          el.classList.remove('drag-over', 'drag-over-below');
          if (dragIdx === null || dragIdx === idx) return;
          const rect = el.getBoundingClientRect();
          const midY = rect.top + rect.height / 2;
          let targetIdx = e.clientY < midY ? idx : idx + 1;
          if (dragIdx < targetIdx) targetIdx--;
          moveItem(dragIdx, targetIdx);
          dragIdx = null;
        });

        listEl.appendChild(el);
      });
    }

    function moveItem(fromIdx, toIdx) {
      if (submitted) return;
      if (toIdx < 0 || toIdx >= items.length || fromIdx === toIdx) return;
      const item = items.splice(fromIdx, 1)[0];
      items.splice(toIdx, 0, item);
      render();
    }

    confirmBtn.addEventListener('click', async () => {
      if (submitted) return;
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Confirmed';
      statusEl.textContent = 'Order: ' + items.join(', ');
      await submitResult(toolArgs.key, JSON.stringify(items));
    });
`;

export function buildRankingHtml(): string {
  return buildAppHtml({
    appName: 'Ranking',
    version: VERSION,
    css,
    bodyHtml,
    appJs,
    submitToolName: '_submitRanking',
  });
}
