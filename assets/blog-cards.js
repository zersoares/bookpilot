(function () {
  'use strict';
  const grid = document.getElementById('cards');
  const controls = document.getElementById('blog-more');
  const button = document.getElementById('blog-more-button');
  const label = document.getElementById('blog-more-label');
  const arrow = document.getElementById('blog-more-arrow');
  if (!grid || !controls || !button || !label || !arrow) return;

  const limit = 6;
  const q = document.getElementById('q');
  const cat = document.getElementById('cat');
  let expanded = false;

  // Filter state is stored separately by the existing search/category script.
  // Read the current filters so reset or restored form values also work.
  function applyFilters() {
    const search = q ? q.value.toLowerCase() : '';
    const category = cat ? cat.value : '';
    grid.querySelectorAll(':scope > article.card').forEach(function (card) {
      card.hidden = Boolean(
        (search && !(card.dataset.title || '').includes(search)) ||
        (category && card.dataset.category !== category)
      );
    });
  }

  function render() {
    const cards = Array.from(grid.querySelectorAll(':scope > article.card'));
    // The existing search and category controls use [hidden] to exclude cards.
    const matching = cards.filter(function (card) { return !card.hidden; });
    cards.forEach(function (card) {
      card.classList.toggle('blog-card--collapsed', false);
    });
    matching.forEach(function (card, index) {
      card.classList.toggle('blog-card--collapsed', !expanded && index >= limit);
    });
    controls.hidden = matching.length <= limit;
    button.setAttribute('aria-expanded', String(expanded));
    label.textContent = expanded ? 'Show fewer' : 'Show more articles';
    arrow.textContent = expanded ? '↑' : '↓';
  }

  button.addEventListener('click', function () {
    expanded = !expanded;
    render();
    if (!expanded) {
      const top = grid.getBoundingClientRect().top;
      if (top < 0) grid.scrollIntoView({block: 'start', behavior: 'auto'});
      button.focus({preventScroll: true});
    }
  });

  function onFilterChange() {
    expanded = false;
    applyFilters();
    render();
  }
  if (q) q.addEventListener('input', onFilterChange);
  if (cat) cat.addEventListener('change', onFilterChange);
  window.addEventListener('pageshow', function () {
    applyFilters();
    render();
  });

  new MutationObserver(render).observe(grid, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['hidden']
  });

  applyFilters();
  render();
})();
