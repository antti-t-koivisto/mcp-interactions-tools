import { buildAppHtml } from '../../shared/html-builder.js';

const VERSION = '0.12.0';

const css = `
    .rating-section {
      margin-bottom: 12px;
    }

    .rating-label {
      font-size: 13px;
      font-weight: 500;
      color: var(--text);
      margin-bottom: 6px;
    }

    .stars-row {
      display: flex;
      gap: 4px;
    }

    .star-btn {
      width: 32px;
      height: 32px;
      border: none;
      background: none;
      cursor: pointer;
      font-size: 24px;
      line-height: 1;
      color: var(--border);
      transition: color 0.1s, transform 0.1s;
      padding: 0;
    }

    .star-btn:hover { transform: scale(1.15); }
    .star-btn.active { color: #f59e0b; }
    .star-btn.hovered { color: #fbbf24; }
    .star-btn:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
      border-radius: 2px;
    }

    .numeric-row {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
    }

    .num-btn {
      width: 36px;
      height: 36px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg);
      color: var(--text);
      font-family: var(--font);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
    }

    .num-btn:hover {
      border-color: var(--accent);
      background: color-mix(in srgb, var(--accent) 8%, var(--bg));
    }

    .num-btn.selected {
      border-color: var(--accent);
      background: var(--accent);
      color: white;
    }

    .num-btn:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }

    .comment-area {
      width: 100%;
      min-height: 60px;
      padding: 8px 12px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg);
      color: var(--text);
      font-family: var(--font);
      font-size: 13px;
      resize: vertical;
      margin-top: 10px;
    }

    .comment-area:focus {
      outline: 2px solid var(--accent);
      outline-offset: -1px;
      border-color: var(--accent);
    }
`;

const bodyHtml = `
  <div id="root">
    <div class="app-title" id="title">Loading...</div>
    <div id="ratingSections"></div>
    <textarea class="comment-area hidden" id="comment" placeholder="Any additional feedback..."></textarea>
    <div class="action-row">
      <button class="btn btn-primary" id="submitBtn" disabled>Submit</button>
    </div>
  </div>
`;

const appJs = `
    const titleEl = document.getElementById('title');
    const sectionsEl = document.getElementById('ratingSections');
    const commentEl = document.getElementById('comment');
    const submitBtn = document.getElementById('submitBtn');

    // ratings: { categoryOrDefault: number }
    let ratings = {};
    let hoverRating = {};  // for star hover preview

    function getCategories() {
      if (toolArgs.categories && toolArgs.categories.length > 0) return toolArgs.categories;
      return ['__default__'];
    }

    function isStars() {
      return (toolArgs.ratingType || 'stars') === 'stars';
    }

    function render() {
      if (!toolArgs) return;
      titleEl.textContent = toolArgs.title || '';

      const categories = getCategories();
      const stars = isStars();
      const maxVal = stars ? 5 : 10;

      sectionsEl.innerHTML = '';

      categories.forEach((cat) => {
        const section = document.createElement('div');
        section.className = 'rating-section';

        if (cat !== '__default__') {
          const label = document.createElement('div');
          label.className = 'rating-label';
          label.textContent = cat;
          section.appendChild(label);
        }

        const row = document.createElement('div');
        row.className = stars ? 'stars-row' : 'numeric-row';

        for (let i = 1; i <= maxVal; i++) {
          const btn = document.createElement('button');

          if (stars) {
            btn.className = 'star-btn';
            const current = ratings[cat] || 0;
            const hover = hoverRating[cat] || 0;
            if (i <= current) btn.classList.add('active');
            if (hover && i <= hover && i > current) btn.classList.add('hovered');
            btn.textContent = '\\u2605';
            btn.addEventListener('mouseenter', () => {
              if (submitted) return;
              hoverRating[cat] = i;
              render();
            });
            btn.addEventListener('mouseleave', () => {
              if (submitted) return;
              hoverRating[cat] = 0;
              render();
            });
          } else {
            btn.className = 'num-btn' + (ratings[cat] === i ? ' selected' : '');
            btn.textContent = String(i);
          }

          btn.addEventListener('click', () => {
            if (submitted) return;
            ratings[cat] = i;
            render();
          });

          if (submitted) btn.disabled = true;
          row.appendChild(btn);
        }

        section.appendChild(row);
        sectionsEl.appendChild(section);
      });

      // Comment
      const showComment = toolArgs.showComment !== false;
      if (showComment) {
        commentEl.classList.remove('hidden');
        if (toolArgs.commentPlaceholder) commentEl.placeholder = toolArgs.commentPlaceholder;
      } else {
        commentEl.classList.add('hidden');
      }

      // Submit enabled when all categories have a rating
      const allRated = categories.every((cat) => ratings[cat] > 0);
      submitBtn.disabled = submitted || !allRated;
    }

    submitBtn.addEventListener('click', async () => {
      if (submitted) return;
      const categories = getCategories();
      let rating;
      if (categories.length === 1 && categories[0] === '__default__') {
        rating = ratings['__default__'];
      } else {
        rating = {};
        categories.forEach((cat) => { rating[cat] = ratings[cat]; });
      }

      const result = { rating: rating };
      const showComment = toolArgs.showComment !== false;
      if (showComment && commentEl.value.trim()) {
        result.comment = commentEl.value.trim();
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitted';
      commentEl.disabled = true;
      statusEl.textContent = typeof rating === 'number'
        ? 'Rating: ' + rating
        : 'Ratings submitted';

      await submitResult(toolArgs.key, JSON.stringify(result));
    });

    commentEl.addEventListener('input', () => {
      // comment is optional, no need to re-validate
    });
`;

export function buildRatingHtml(): string {
  return buildAppHtml({
    appName: 'Rating',
    version: VERSION,
    css,
    bodyHtml,
    appJs,
    submitToolName: '_submitRating',
  });
}
