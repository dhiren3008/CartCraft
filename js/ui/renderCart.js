import { formatCurrency } from '../utils/pricing.js';
import { syncScrollLock } from './feedback.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DRAWER_TRANSITION_MS = 280;

let lastFocusedBeforeDrawer = null;
let drawerCloseTimerId = null;
let drawerCloseTransitionHandler = null;

function cancelPendingDrawerClose(drawer) {
  if (drawerCloseTimerId) {
    window.clearTimeout(drawerCloseTimerId);
    drawerCloseTimerId = null;
  }
  if (drawer && drawerCloseTransitionHandler) {
    drawer.removeEventListener('transitionend', drawerCloseTransitionHandler);
    drawerCloseTransitionHandler = null;
  }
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

function createTrashIcon() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const polyline = document.createElementNS(SVG_NS, 'polyline');
  polyline.setAttribute('points', '3 6 5 6 21 6');

  const pathBody = document.createElementNS(SVG_NS, 'path');
  pathBody.setAttribute('d', 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6');

  const pathLeft = document.createElementNS(SVG_NS, 'path');
  pathLeft.setAttribute('d', 'M10 11v6');

  const pathRight = document.createElementNS(SVG_NS, 'path');
  pathRight.setAttribute('d', 'M14 11v6');

  svg.append(polyline, pathBody, pathLeft, pathRight);
  return svg;
}

function createCartItemElement(item) {
  const li = createElement('li', 'cart-item');
  li.dataset.productId = item.productId;
  li.dataset.price = String(item.price);
  li.dataset.name = item.name;
  li.dataset.image = item.image;

  const img = createElement('img', 'cart-item__thumb');
  img.src = item.image;
  img.alt = item.alt || item.name;
  img.width = 64;
  img.height = 64;

  const details = createElement('div', 'cart-item__details');

  // Top row: title + remove button
  const topRow = createElement('div', 'cart-item__top');
  const title = createElement('h3', 'cart-item__title', item.name);

  const removeBtn = createElement('button', 'icon-btn icon-btn--danger');
  removeBtn.type = 'button';
  removeBtn.setAttribute('aria-label', `Remove ${item.name} from cart`);
  removeBtn.dataset.action = 'remove-item';
  removeBtn.dataset.productId = item.productId;
  removeBtn.appendChild(createTrashIcon());
  topRow.append(title, removeBtn);

  const unitPrice = createElement(
    'p',
    'cart-item__unit-price',
    `${formatCurrency(item.price)} each`
  );

  // Bottom row: quantity stepper + line total
  const bottomRow = createElement('div', 'cart-item__bottom');
  const qtyControl = createElement('div', 'qty-control');
  qtyControl.setAttribute('role', 'group');
  qtyControl.setAttribute('aria-label', `Quantity for ${item.name}`);

  const decreaseBtn = createElement('button', 'qty-control__btn', '−');
  decreaseBtn.type = 'button';
  decreaseBtn.setAttribute('aria-label', 'Decrease quantity');
  decreaseBtn.dataset.action = 'decrease-qty';
  decreaseBtn.dataset.productId = item.productId;

  const qtyValue = createElement('span', 'qty-control__value', String(item.quantity));
  qtyValue.setAttribute('aria-live', 'polite');

  const increaseBtn = createElement('button', 'qty-control__btn', '+');
  increaseBtn.type = 'button';
  increaseBtn.setAttribute('aria-label', 'Increase quantity');
  increaseBtn.dataset.action = 'increase-qty';
  increaseBtn.dataset.productId = item.productId;

  if (item.quantity >= item.stock) {
    increaseBtn.disabled = true;
    increaseBtn.setAttribute('aria-disabled', 'true');
  }

  qtyControl.append(decreaseBtn, qtyValue, increaseBtn);

  const lineTotal = createElement(
    'strong',
    'cart-item__line-total',
    formatCurrency(item.lineTotal)
  );

  bottomRow.append(qtyControl, lineTotal);
  details.append(topRow, unitPrice, bottomRow);
  li.append(img, details);

  return li;
}

function updateCartItemElement(li, item) {
  const qtyValue = li.querySelector('.qty-control__value');
  const lineTotal = li.querySelector('.cart-item__line-total');
  const decreaseBtn = li.querySelector('[data-action="decrease-qty"]');
  const increaseBtn = li.querySelector('[data-action="increase-qty"]');

  if (qtyValue) {
    qtyValue.textContent = String(item.quantity);
  }
  if (lineTotal) {
    lineTotal.textContent = formatCurrency(item.lineTotal);
  }

  if (increaseBtn) {
    const atMaxStock = item.quantity >= item.stock;
    if (atMaxStock && document.activeElement === increaseBtn && decreaseBtn) {
      decreaseBtn.focus({ preventScroll: true });
    }
    increaseBtn.disabled = atMaxStock;
    increaseBtn.setAttribute('aria-disabled', String(atMaxStock));
  }
}

function reconcileCartItemsList(itemsList, items) {
  const active = document.activeElement;
  const focusedInList = active instanceof HTMLElement && itemsList.contains(active);
  const focusedProductId = focusedInList ? active.closest('.cart-item')?.dataset.productId : '';
  const focusedAction = focusedInList ? active.dataset.action : '';

  const existingById = new Map();
  for (const child of Array.from(itemsList.children)) {
    if (child instanceof HTMLElement && child.dataset.productId) {
      existingById.set(child.dataset.productId, child);
    }
  }

  const nextNodes = items.map((item) => {
    const existing = existingById.get(item.productId);
    if (
      existing &&
      existing.dataset.price === String(item.price) &&
      existing.dataset.name === item.name &&
      existing.dataset.image === item.image
    ) {
      updateCartItemElement(existing, item);
      existingById.delete(item.productId);
      return existing;
    }
    return createCartItemElement(item);
  });

  const orderUnchanged =
    itemsList.children.length === nextNodes.length &&
    nextNodes.every((node, index) => itemsList.children[index] === node);

  if (!orderUnchanged) {
    itemsList.replaceChildren(...nextNodes);

    if (focusedInList && isCartDrawerOpen()) {
      const matchingControl = Array.from(itemsList.querySelectorAll('[data-action][data-product-id]')).find(
        (el) =>
          el.dataset.productId === focusedProductId &&
          el.dataset.action === focusedAction &&
          !el.disabled
      );
      const fallbackControl = itemsList.querySelector('[data-action]:not(:disabled)');
      const closeBtn = document.getElementById('close-cart-btn');
      (matchingControl ?? fallbackControl ?? closeBtn)?.focus({ preventScroll: true });
    }
  }
}

function updateCartBadges(count) {
  const headerBadge = document.getElementById('cart-count-badge');
  const drawerCount = document.getElementById('cart-drawer-count');

  if (headerBadge) {
    const previousCount = Number(headerBadge.dataset.cartCount || 0);
    headerBadge.textContent = String(count);
    headerBadge.dataset.cartCount = String(count);

    if (count > previousCount && headerBadge.classList) {
      headerBadge.classList.remove('is-bouncing');
      void headerBadge.offsetWidth;
      headerBadge.classList.add('is-bouncing');
    }
  }

  if (drawerCount) {
    const noun = count === 1 ? 'item' : 'items';
    drawerCount.textContent = `${count} ${noun}`;
  }
}

function renderBillingSummary(billing) {
  if (!billing) {
    return;
  }

  const subtotalEl = document.getElementById('bill-subtotal');
  const discountLabelEl = document.getElementById('bill-discount-label');
  const discountEl = document.getElementById('bill-discount');
  const couponEl = document.getElementById('bill-coupon-discount');
  const deliveryEl = document.getElementById('bill-delivery');
  const totalEl = document.getElementById('bill-total');
  const checkoutPayableEl = document.getElementById('checkout-payable-amount');

  if (subtotalEl) {
    subtotalEl.textContent = formatCurrency(billing.subtotal);
  }
  if (discountLabelEl) {
    discountLabelEl.textContent = billing.tierDiscountLabel
      ? `(${billing.tierDiscountLabel})`
      : '';
  }
  if (discountEl) {
    discountEl.textContent =
      billing.tierDiscount > 0
        ? formatCurrency(-billing.tierDiscount)
        : formatCurrency(0);
  }
  if (couponEl) {
    couponEl.textContent =
      billing.couponDiscount > 0
        ? formatCurrency(-billing.couponDiscount)
        : formatCurrency(0);
  }
  if (deliveryEl) {
    if (billing.subtotal <= 0) {
      deliveryEl.textContent = formatCurrency(0);
    } else {
      deliveryEl.textContent = billing.isFreeDelivery
        ? 'Free'
        : formatCurrency(billing.deliveryCharge);
    }
  }

  const formattedTotal = formatCurrency(billing.total);
  if (totalEl) {
    totalEl.textContent = formattedTotal;
  }
  if (checkoutPayableEl) {
    checkoutPayableEl.textContent = formattedTotal;
  }
}

function syncCouponUI(appliedCoupon, billing, isEmpty) {
  const couponInput = document.getElementById('coupon-input');

  if (isEmpty) {
    if (couponInput) {
      couponInput.value = '';
    }
    setCouponFeedback('', '');
    return;
  }

  if (couponInput && document.activeElement !== couponInput && appliedCoupon) {
    couponInput.value = appliedCoupon;
  }

  if (billing?.couponStatus) {
    setCouponFeedback(
      billing.couponStatus.message,
      billing.couponStatus.valid ? 'success' : 'error'
    );
  } else if (!appliedCoupon) {
    setCouponFeedback('', '');
  }
}

/**
 * Sets or clears the inline coupon status message below #coupon-form.
 */
export function setCouponFeedback(message = '', variant = '') {
  const feedbackEl = document.getElementById('coupon-feedback');
  if (!feedbackEl) {
    return;
  }

  feedbackEl.textContent = message;
  feedbackEl.classList.remove('form-feedback--success', 'form-feedback--error');

  if (variant === 'success') {
    feedbackEl.classList.add('form-feedback--success');
  } else if (variant === 'error') {
    feedbackEl.classList.add('form-feedback--error');
  }
}

/**
 * Returns whether the cart drawer is currently open.
 */
export function isCartDrawerOpen() {
  const drawer = document.getElementById('cart-drawer');
  return Boolean(drawer && !drawer.hidden && drawer.classList.contains('is-open'));
}

/**
 * Slides open the shopping cart drawer and locks background scroll.
 */
export function openCartDrawer() {
  const drawer = document.getElementById('cart-drawer');
  const backdrop = document.getElementById('cart-backdrop');
  const toggleBtn = document.getElementById('cart-toggle-btn');

  if (!drawer || isCartDrawerOpen()) {
    return;
  }

  cancelPendingDrawerClose(drawer);

  const active = document.activeElement;
  if (active instanceof HTMLElement && !drawer.contains(active)) {
    lastFocusedBeforeDrawer = active;
  }

  if (backdrop) {
    backdrop.hidden = false;
  }

  drawer.hidden = false;
  void drawer.offsetWidth;
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
  toggleBtn?.setAttribute('aria-expanded', 'true');

  syncScrollLock();

  const closeBtn = document.getElementById('close-cart-btn');
  (closeBtn ?? drawer).focus({ preventScroll: true });
}

/**
 * Closes the shopping cart drawer, unlocks scroll, and restores focus.
 */
export function closeCartDrawer() {
  const drawer = document.getElementById('cart-drawer');
  const backdrop = document.getElementById('cart-backdrop');
  const toggleBtn = document.getElementById('cart-toggle-btn');

  if (!drawer || (drawer.hidden && !drawer.classList.contains('is-open'))) {
    return;
  }

  cancelPendingDrawerClose(drawer);

  drawer.classList.remove('is-open');
  drawer.setAttribute('aria-hidden', 'true');

  if (backdrop) {
    backdrop.hidden = true;
  }
  toggleBtn?.setAttribute('aria-expanded', 'false');

  syncScrollLock();

  if (lastFocusedBeforeDrawer && lastFocusedBeforeDrawer.isConnected) {
    lastFocusedBeforeDrawer.focus({ preventScroll: true });
  }
  lastFocusedBeforeDrawer = null;

  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) {
    drawer.hidden = true;
    return;
  }

  const finishClose = () => {
    cancelPendingDrawerClose(drawer);
    if (!drawer.classList.contains('is-open')) {
      drawer.hidden = true;
    }
  };

  drawerCloseTransitionHandler = (event) => {
    if (event.target === drawer && event.propertyName === 'transform') {
      finishClose();
    }
  };

  drawer.addEventListener('transitionend', drawerCloseTransitionHandler);
  drawerCloseTimerId = window.setTimeout(finishClose, DRAWER_TRANSITION_MS);
}

/**
 * Renders cart items, empty state, badges, coupon feedback, and billing totals.
 */
export function renderCart({ items = [], count = 0, billing = null, appliedCoupon = '' } = {}) {
  const itemsList = document.getElementById('cart-items-list');
  const emptyState = document.getElementById('cart-empty-state');
  const summaryFooter = document.getElementById('cart-summary-footer');
  const clearBtn = document.getElementById('clear-cart-btn');
  const checkoutBtn = document.getElementById('proceed-checkout-btn');

  const isEmpty = items.length === 0;

  updateCartBadges(count);

  if (clearBtn) {
    clearBtn.disabled = isEmpty;
    clearBtn.setAttribute('aria-disabled', String(isEmpty));
  }
  if (checkoutBtn) {
    checkoutBtn.disabled = isEmpty;
    checkoutBtn.setAttribute('aria-disabled', String(isEmpty));
  }

  if (itemsList && emptyState) {
    if (isEmpty) {
      const active = document.activeElement;
      const focusInsideCartContent =
        active instanceof HTMLElement &&
        (itemsList.contains(active) || Boolean(summaryFooter?.contains(active)));

      itemsList.replaceChildren();
      itemsList.hidden = true;
      emptyState.hidden = false;

      if (focusInsideCartContent && isCartDrawerOpen()) {
        document.getElementById('close-cart-btn')?.focus({ preventScroll: true });
      }
    } else {
      itemsList.hidden = false;
      emptyState.hidden = true;
      reconcileCartItemsList(itemsList, items);
    }
  }

  if (summaryFooter) {
    summaryFooter.hidden = isEmpty;
  }

  renderBillingSummary(billing);
  syncCouponUI(appliedCoupon, billing, isEmpty);
}