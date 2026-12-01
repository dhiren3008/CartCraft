import { LOW_STOCK_THRESHOLD, getCategoryLabel } from '../data/products.js';
import { formatCurrency } from '../utils/pricing.js';

function getStockStatus(stock) {
  if (stock <= 0) {
    return {
      isOutOfStock: true,
      className: 'stock-badge stock-badge--out',
      label: 'Out of Stock',
    };
  }

  if (stock <= LOW_STOCK_THRESHOLD) {
    return {
      isOutOfStock: false,
      className: 'stock-badge stock-badge--low',
      label: `Low Stock (${stock})`,
    };
  }

  return {
    isOutOfStock: false,
    className: 'stock-badge stock-badge--in',
    label: `In Stock (${stock})`,
  };
}

function createElement(tag, className = '', text = '') {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text) {
    element.textContent = text;
  }
  return element;
}

function createProductCard(product) {
  const stockStatus = getStockStatus(product.stock);

  const card = createElement(
    'article',
    stockStatus.isOutOfStock ? 'product-card product-card--out-of-stock' : 'product-card'
  );
  card.dataset.productId = product.id;
  card.dataset.category = product.category;
  card.dataset.price = String(product.price);
  card.dataset.stock = String(product.stock);
  card.dataset.name = product.name;
  card.dataset.image = product.image;

  // Media section (image + category pill)
  const media = createElement('div', 'product-card__media');
  const img = createElement('img', 'product-card__image');
  img.src = product.image;
  img.alt = product.alt || product.name;
  img.width = 400;
  img.height = 300;
  img.loading = 'lazy';

  const categoryBadge = createElement(
    'span',
    'product-card__category',
    getCategoryLabel(product.category)
  );
  media.append(img, categoryBadge);

  // Body section (title, price + stock, action button)
  const body = createElement('div', 'product-card__body');
  const title = createElement('h2', 'product-card__title', product.name);

  const meta = createElement('div', 'product-card__meta');
  const price = createElement('p', 'product-card__price', formatCurrency(product.price));
  const stockBadge = createElement('span', stockStatus.className, stockStatus.label);
  meta.append(price, stockBadge);

  const addBtn = createElement(
    'button',
    'btn btn--primary btn--full',
    stockStatus.isOutOfStock ? 'Out of Stock' : 'Add to Cart'
  );
  addBtn.type = 'button';
  addBtn.dataset.action = 'add-to-cart';
  addBtn.dataset.productId = product.id;

  if (stockStatus.isOutOfStock) {
    addBtn.disabled = true;
    addBtn.setAttribute('aria-disabled', 'true');
  }

  body.append(title, meta, addBtn);
  card.append(media, body);

  return card;
}

function syncCategoryChips(activeCategory, allProducts = []) {
  const chipsContainer = document.getElementById('category-chips');
  if (!chipsContainer) {
    return;
  }

  const counts = new Map([['all', allProducts.length]]);
  for (const product of allProducts) {
    counts.set(product.category, (counts.get(product.category) ?? 0) + 1);
  }

  for (const chip of chipsContainer.querySelectorAll('[data-category-chip]')) {
    const category = chip.dataset.categoryChip;
    const isActive = category === activeCategory;
    chip.classList.toggle('is-active', isActive);
    chip.setAttribute('aria-pressed', String(isActive));

    if (allProducts.length > 0) {
      const countEl = chip.querySelector('[data-chip-count]');
      if (countEl) {
        countEl.textContent = String(counts.get(category) ?? 0);
      }
    }
  }
}

function syncFilterControls(filters, allProducts = []) {
  if (!filters) {
    return;
  }

  const controlMap = {
    'search-input': filters.search,
    'price-range-filter': filters.priceRange,
    'sort-select': filters.sort,
  };

  for (const [id, value] of Object.entries(controlMap)) {
    const control = document.getElementById(id);
    const nextValue = String(value ?? '');
    if (control && control.value !== nextValue) {
      control.value = nextValue;
    }
  }

  const searchClearBtn = document.getElementById('search-clear-btn');
  if (searchClearBtn) {
    searchClearBtn.hidden = String(filters.search ?? '').length === 0;
  }

  syncCategoryChips(filters.category ?? 'all', allProducts);

  const resetBtn = document.getElementById('reset-filters-btn');
  if (resetBtn) {
    const activeCount = [
      String(filters.search ?? '').trim() !== '',
      (filters.category ?? 'all') !== 'all',
      (filters.priceRange ?? 'all') !== 'all',
      (filters.sort ?? 'default') !== 'default',
    ].filter(Boolean).length;

    resetBtn.disabled = activeCount === 0;
    resetBtn.setAttribute('aria-disabled', String(activeCount === 0));
    resetBtn.textContent = activeCount > 0 ? `Reset Filters (${activeCount})` : 'Reset Filters';
  }
}

function updateResultsCount(visibleCount, totalCount) {
  const resultsEl = document.getElementById('results-count');
  if (!resultsEl) {
    return;
  }

  if (visibleCount === totalCount) {
    const noun = totalCount === 1 ? 'product' : 'products';
    resultsEl.textContent = `Showing ${totalCount} ${noun}`;
    return;
  }

  resultsEl.textContent = `Showing ${visibleCount} of ${totalCount} products`;
}

function hasMatchingRenderedProducts(grid, products) {
  if (grid.hidden || grid.children.length !== products.length) {
    return false;
  }

  return products.every((product, index) => {
    const card = grid.children[index];
    return (
      card instanceof HTMLElement &&
      card.dataset.productId === product.id &&
      card.dataset.category === product.category &&
      card.dataset.price === String(product.price) &&
      card.dataset.stock === String(product.stock) &&
      card.dataset.name === product.name &&
      card.dataset.image === product.image
    );
  });
}

function captureGridFocus(grid) {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !grid.contains(active)) {
    return null;
  }
  const productId = active.dataset.productId || active.closest('[data-product-id]')?.dataset.productId;
  const action = active.dataset.action;
  return productId && action ? { productId, action } : null;
}

function restoreGridFocus(grid, focusSnapshot) {
  if (!focusSnapshot) {
    return;
  }

  const target = Array.from(grid.querySelectorAll('[data-action][data-product-id]')).find(
    (el) =>
      el.dataset.productId === focusSnapshot.productId &&
      el.dataset.action === focusSnapshot.action &&
      !el.disabled
  );

  target?.focus({ preventScroll: true });
}

/**
 * Renders the filtered product grid, empty state, results count, and filter UI.
 */
export function renderProducts({
  products = [],
  allProducts = [],
  totalCount = allProducts.length || products.length,
  filters = null,
} = {}) {
  const grid = document.getElementById('product-grid');
  const emptyState = document.getElementById('products-empty-state');

  syncFilterControls(filters, allProducts);
  updateResultsCount(products.length, totalCount);

  if (!grid || !emptyState) {
    return;
  }

  const activeEl = document.activeElement;
  const wasFocusedInGrid = activeEl instanceof HTMLElement && grid.contains(activeEl);
  const wasFocusedInEmpty = activeEl instanceof HTMLElement && emptyState.contains(activeEl);

  if (products.length === 0) {
    if (grid.hidden && grid.children.length === 0 && !emptyState.hidden) {
      return;
    }

    grid.replaceChildren();
    grid.hidden = true;
    emptyState.hidden = false;

    if (wasFocusedInGrid) {
      const resetBtn = emptyState.querySelector('[data-action="reset-filters"]');
      resetBtn?.focus({ preventScroll: true });
    }
    return;
  }

  if (hasMatchingRenderedProducts(grid, products) && emptyState.hidden) {
    return;
  }

  const focusSnapshot = captureGridFocus(grid);
  const fragment = document.createDocumentFragment();
  for (const product of products) {
    fragment.appendChild(createProductCard(product));
  }

  grid.replaceChildren(fragment);
  grid.hidden = false;
  emptyState.hidden = true;

  if (wasFocusedInEmpty) {
    const searchInput = document.getElementById('search-input');
    searchInput?.focus({ preventScroll: true });
  } else {
    restoreGridFocus(grid, focusSnapshot);
  }
}