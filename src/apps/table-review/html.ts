import { buildAppHtml } from '../../shared/html-builder.js';

const VERSION = '0.12.0';

const css = `
    .table-wrap {
      overflow-x: auto;
      margin-top: 4px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }

    thead {
      position: sticky;
      top: 0;
      z-index: 1;
    }

    th {
      background: color-mix(in srgb, var(--border) 40%, var(--bg));
      padding: 8px 12px;
      text-align: left;
      font-weight: 600;
      font-size: 12px;
      color: var(--text);
      border-bottom: 1px solid var(--border);
      white-space: nowrap;
      user-select: none;
    }

    th.sortable { cursor: pointer; }
    th.sortable:hover { background: color-mix(in srgb, var(--accent) 10%, var(--bg)); }

    th .sort-arrow {
      margin-left: 4px;
      font-size: 10px;
      color: var(--text-secondary);
    }

    th .sort-arrow.active { color: var(--accent); }

    td {
      padding: 6px 12px;
      border-bottom: 1px solid color-mix(in srgb, var(--border) 50%, var(--bg));
      color: var(--text);
      max-width: 300px;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    tr:hover td { background: color-mix(in srgb, var(--accent) 4%, var(--bg)); }

    tr.selected td { background: color-mix(in srgb, var(--accent) 10%, var(--bg)); }

    td.editable {
      cursor: text;
      position: relative;
    }

    td.editable:hover::after {
      content: '\\270E';
      position: absolute;
      right: 4px;
      top: 50%;
      transform: translateY(-50%);
      font-size: 10px;
      color: var(--text-secondary);
    }

    td.editing {
      padding: 2px 4px;
    }

    td.editing input {
      width: 100%;
      padding: 4px 8px;
      border: 1px solid var(--accent);
      border-radius: 3px;
      background: var(--bg);
      color: var(--text);
      font-family: var(--font);
      font-size: 13px;
      outline: none;
    }

    .select-cell { width: 32px; text-align: center; }

    .select-cell input {
      width: 16px;
      height: 16px;
      accent-color: var(--accent);
    }

    .table-info {
      font-size: 11px;
      color: var(--text-secondary);
      margin-top: 6px;
    }
`;

const bodyHtml = `
  <div id="root">
    <div class="app-title" id="title">Loading...</div>
    <div class="table-wrap" id="tableWrap"></div>
    <div class="table-info" id="tableInfo"></div>
    <div class="action-row">
      <button class="btn btn-primary" id="confirmBtn">Confirm</button>
    </div>
  </div>
`;

const appJs = `
    const titleEl = document.getElementById('title');
    const tableWrap = document.getElementById('tableWrap');
    const tableInfo = document.getElementById('tableInfo');
    const confirmBtn = document.getElementById('confirmBtn');

    let rows = [];        // working copy of data
    let selectedSet = new Set();
    let sortCol = null;
    let sortAsc = true;
    let editingCell = null; // { rowIdx, colKey }

    function render() {
      if (!toolArgs) return;
      titleEl.textContent = toolArgs.title || '';

      const columns = toolArgs.columns || [];
      const selectable = toolArgs.selectable || 'none';

      // Initialize rows on first render
      if (rows.length === 0 && toolArgs.rows) {
        rows = toolArgs.rows.map((r) => ({ ...r }));
      }

      // Sort
      let displayRows = rows.map((r, i) => ({ ...r, _origIdx: i }));
      if (sortCol) {
        displayRows.sort((a, b) => {
          const va = a[sortCol] ?? '';
          const vb = b[sortCol] ?? '';
          if (typeof va === 'number' && typeof vb === 'number') {
            return sortAsc ? va - vb : vb - va;
          }
          const sa = String(va).toLowerCase();
          const sb = String(vb).toLowerCase();
          if (sa < sb) return sortAsc ? -1 : 1;
          if (sa > sb) return sortAsc ? 1 : -1;
          return 0;
        });
      }

      tableWrap.innerHTML = '';
      const table = document.createElement('table');
      const thead = document.createElement('thead');
      const headerRow = document.createElement('tr');

      // Selection header
      if (selectable !== 'none') {
        const th = document.createElement('th');
        th.className = 'select-cell';
        if (selectable === 'multi') {
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = selectedSet.size === rows.length && rows.length > 0;
          cb.addEventListener('change', () => {
            if (submitted) return;
            if (cb.checked) {
              rows.forEach((_, i) => selectedSet.add(i));
            } else {
              selectedSet.clear();
            }
            render();
          });
          if (submitted) cb.disabled = true;
          th.appendChild(cb);
        }
        headerRow.appendChild(th);
      }

      // Column headers
      columns.forEach((col) => {
        const th = document.createElement('th');
        const canSort = col.sortable !== false;
        if (canSort) th.classList.add('sortable');
        th.textContent = col.label;

        if (canSort) {
          const arrow = document.createElement('span');
          arrow.className = 'sort-arrow' + (sortCol === col.key ? ' active' : '');
          if (sortCol === col.key) {
            arrow.textContent = sortAsc ? ' \\u25B2' : ' \\u25BC';
          } else {
            arrow.textContent = ' \\u25B2';
          }
          th.appendChild(arrow);

          th.addEventListener('click', () => {
            if (sortCol === col.key) {
              sortAsc = !sortAsc;
            } else {
              sortCol = col.key;
              sortAsc = true;
            }
            render();
          });
        }

        headerRow.appendChild(th);
      });

      thead.appendChild(headerRow);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');

      displayRows.forEach((row) => {
        const origIdx = row._origIdx;
        const tr = document.createElement('tr');
        if (selectedSet.has(origIdx)) tr.classList.add('selected');

        // Selection cell
        if (selectable !== 'none') {
          const td = document.createElement('td');
          td.className = 'select-cell';
          const input = document.createElement('input');
          input.type = selectable === 'single' ? 'radio' : 'checkbox';
          if (selectable === 'single') input.name = 'table-select';
          input.checked = selectedSet.has(origIdx);
          input.addEventListener('change', () => {
            if (submitted) return;
            if (selectable === 'single') {
              selectedSet.clear();
              if (input.checked) selectedSet.add(origIdx);
            } else {
              if (input.checked) selectedSet.add(origIdx);
              else selectedSet.delete(origIdx);
            }
            render();
          });
          if (submitted) input.disabled = true;
          td.appendChild(input);
          tr.appendChild(td);
        }

        // Data cells
        columns.forEach((col) => {
          const td = document.createElement('td');
          const isEditing = editingCell && editingCell.rowIdx === origIdx && editingCell.colKey === col.key;

          if (isEditing && !submitted) {
            td.className = 'editing';
            const input = document.createElement('input');
            input.value = row[col.key] !== undefined ? String(row[col.key]) : '';
            input.addEventListener('blur', () => {
              rows[origIdx][col.key] = input.value;
              editingCell = null;
              render();
            });
            input.addEventListener('keydown', (e) => {
              if (e.key === 'Enter') { input.blur(); }
              if (e.key === 'Escape') { editingCell = null; render(); }
            });
            td.appendChild(input);
            setTimeout(() => input.focus(), 0);
          } else {
            td.textContent = row[col.key] !== undefined ? String(row[col.key]) : '';
            if (col.editable && !submitted) {
              td.classList.add('editable');
              td.addEventListener('dblclick', () => {
                editingCell = { rowIdx: origIdx, colKey: col.key };
                render();
              });
            }
          }

          tr.appendChild(td);
        });

        tbody.appendChild(tr);
      });

      table.appendChild(tbody);
      tableWrap.appendChild(table);

      // Info text
      const parts = [];
      parts.push(rows.length + ' row' + (rows.length !== 1 ? 's' : ''));
      if (selectable !== 'none') {
        parts.push(selectedSet.size + ' selected');
      }
      tableInfo.textContent = parts.join(' \\u00B7 ');
    }

    confirmBtn.addEventListener('click', async () => {
      if (submitted) return;
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Confirmed';

      const result = {
        selectedRows: Array.from(selectedSet).sort((a, b) => a - b),
        data: rows,
      };

      statusEl.textContent = 'Table reviewed';
      await submitResult(toolArgs.key, JSON.stringify(result));
    });
`;

export function buildTableReviewHtml(): string {
  return buildAppHtml({
    appName: 'TableReview',
    version: VERSION,
    css,
    bodyHtml,
    appJs,
    submitToolName: '_submitTableReview',
  });
}
