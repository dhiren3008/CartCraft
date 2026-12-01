import { store } from './state/store.js';
import { validateCheckoutField } from './utils/validation.js';
import {
  initFeedback,
  showToast,
  confirmAction,
  openModal,
  closeModal,
  getTopmostOpenModal,
  trapFocusInOverlay,
} from './ui/feedback.js';
import { renderProducts } from './ui/renderProducts.js';
import {
  renderCart,
  openCartDrawer,
  closeCartDrawer,
  isCartDrawerOpen,
  setCouponFeedback,
} from './ui/renderCart.js';
import { renderOrders, openOrderDetailsModal } from './ui/renderOrders.js';

const CHECKOUT_FIELDS = ['fullName', 'email', 'phone', 'pincode', 'address', 'paymentMethod'];

function renderActiveView(activeView) {
  for (const tab of document.querySelectorAll('[data-view]')) {
    const isActive = tab.dataset.view === activeView;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
    tab.setAttribute('tabindex', isActive ? '0' : '-1');
  }

  for (const panel of document.querySelectorAll('[data-view-panel]')) {
    const isActive = panel.dataset.viewPanel === activeView;
    panel.classList.toggle('is-active', isActive);
    panel.hidden = !isActive;
  }
}

function renderApp() {
  renderActiveView(store.getActiveView());

  const allProducts = store.getProducts();

  renderProducts({
    products: store.getFilteredProducts(),
    allProducts,
    totalCount: allProducts.length,
    filters: store.getFilters(),
  });

  renderCart({
    items: store.getCartDetailedItems(),
    count: store.getCartCount(),
    billing: store.getBillingSummary(),
    appliedCoupon: store.getAppliedCoupon(),
  });

  renderOrders(store.getOrders());
}

function getCheckoutFormValues(form) {
  const values = {};
  for (const fieldName of CHECKOUT_FIELDS) {
    const control = form.elements.namedItem(fieldName);
    values[fieldName] = control ? control.value : '';
  }
  return values;
}

function getCheckoutFieldTargets(form, fieldName) {
  const control = form?.elements.namedItem(fieldName);
  if (!control) {
    return { container: null, focusTarget: null };
  }

  if (control instanceof HTMLElement) {
    return { container: control, focusTarget: control };
  }

  if (typeof control.length === 'number' && control.length > 0) {
    const firstItem = control[0];
    if (firstItem instanceof HTMLElement) {
      return {
        container: firstItem.closest('fieldset') ?? firstItem,
        focusTarget: firstItem,
      };
    }
  }

  return { container: null, focusTarget: null };
}

function setCheckoutFieldError(form, fieldName, message = '') {
  const errorEl = document.getElementById(`error-${fieldName}`);
  if (errorEl) {
    errorEl.textContent = message;
  }

  const { container } = getCheckoutFieldTargets(form, fieldName);
  if (container) {
    const hasError = Boolean(message);
    container.classList.toggle('is-invalid', hasError);
    if (hasError) {
      container.setAttribute('aria-invalid', 'true');
    } else {
      container.removeAttribute('aria-invalid');
    }
  }
}

function clearCheckoutErrors(form) {
  if (!form) {
    return;
  }
  for (const fieldName of CHECKOUT_FIELDS) {
    setCheckoutFieldError(form, fieldName, '');
  }
}

function restoreCartFocusIfOpen() {
  if (!isCartDrawerOpen()) {
    return;
  }
  const drawer = document.getElementById('cart-drawer');
  if (drawer && !drawer.contains(document.activeElement)) {
    const closeBtn = document.getElementById('close-cart-btn');
    (closeBtn ?? drawer).focus({ preventScroll: true });
  }
}

async function confirmAndRemoveCartItem(productId) {
  const item = store.getCartDetailedItems().find((entry) => entry.productId === productId);
  if (!item) {
    return;
  }

  const confirmed = await confirmAction({
    title: 'Remove Item?',
    message: `Remove "${item.name}" from your shopping cart?`,
    confirmText: 'Remove',
    variant: 'danger',
  });

  if (!confirmed) {
    return;
  }

  const result = store.removeFromCart(productId);
  restoreCartFocusIfOpen();
  if (result.message) {
    showToast(result.message, result.ok ? 'info' : 'error');
  }
}

async function handleClearCart() {
  if (store.getCartCount() === 0) {
    return;
  }

  const confirmed = await confirmAction({
    title: 'Clear Cart?',
    message: 'Remove all items and any applied promo code from your cart?',
    confirmText: 'Clear Cart',
    variant: 'danger',
  });

  if (!confirmed) {
    return;
  }

  const result = store.clearCart();
  restoreCartFocusIfOpen();
  if (result.message) {
    showToast(result.message, 'info');
  }
}

function handleQuantityStep(productId, delta) {
  const item = store.getCartDetailedItems().find((entry) => entry.productId === productId);
  if (!item) {
    return;
  }

  const nextQty = item.quantity + delta;
  if (nextQty <= 0) {
    confirmAndRemoveCartItem(productId);
    return;
  }

  const result = store.updateCartQuantity(productId, nextQty);
  if (!result.ok && result.message) {
    showToast(result.message, 'error');
  }
}

function handleOpenCheckout() {
  if (store.getCartCount() === 0) {
    showToast('Add at least one item to proceed to checkout.', 'error');
    return;
  }

  const checkoutForm = document.getElementById('checkout-form');
  clearCheckoutErrors(checkoutForm);

  const firstInput = document.getElementById('checkout-name');
  openModal('checkout-modal', firstInput);
}

const ACTION_HANDLERS = {
  'open-cart': () => openCartDrawer(),
  'close-cart': () => closeCartDrawer(),
  'clear-cart': () => handleClearCart(),
  'reset-filters': () => store.resetFilters(),
  'clear-search': () => {
    store.setFilters({ search: '' });
    document.getElementById('search-input')?.focus({ preventScroll: true });
  },
  'open-checkout': () => handleOpenCheckout(),
  'go-to-shop': () => store.setActiveView('shop'),
  'add-to-cart': (trigger) => {
    const result = store.addToCart(trigger.dataset.productId, 1);
    showToast(result.message, result.ok ? 'success' : 'error');
  },
  'increase-qty': (trigger) => handleQuantityStep(trigger.dataset.productId, 1),
  'decrease-qty': (trigger) => handleQuantityStep(trigger.dataset.productId, -1),
  'remove-item': (trigger) => confirmAndRemoveCartItem(trigger.dataset.productId),
  'view-order-details': (trigger) => {
    const order = store.getOrderById(trigger.dataset.orderId);
    if (!order) {
      showToast('Order details could not be found.', 'error');
      return;
    }
    openOrderDetailsModal(order);
  },
  'close-modal': (trigger) => closeModal(trigger.dataset.modalTarget),
};

function bindFilterEvents() {
  const categoryChips = document.getElementById('category-chips');
  if (categoryChips) {
    categoryChips.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      const chip = target.closest('[data-category-chip]');
      if (chip instanceof HTMLElement) {
        store.setFilters({ category: chip.dataset.categoryChip });
      }
    });
  }

  const filtersForm = document.getElementById('product-filters-form');
  if (!filtersForm) {
    return;
  }

  filtersForm.addEventListener('submit', (event) => {
    event.preventDefault();
  });

  filtersForm.addEventListener('input', (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.dataset.filter === 'search') {
      store.setFilters({ search: target.value });
    }
  });

  filtersForm.addEventListener('change', (event) => {
    const target = event.target;
    if (target instanceof HTMLSelectElement && target.dataset.filter) {
      store.setFilters({ [target.dataset.filter]: target.value });
    }
  });
}

function bindCouponEvents() {
  const couponForm = document.getElementById('coupon-form');
  const couponInput = document.getElementById('coupon-input');
  if (!couponForm || !couponInput) {
    return;
  }

  couponForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const result = store.applyCoupon(couponInput.value);

    if (result.ok) {
      showToast(result.message, 'success');
    } else {
      setCouponFeedback(result.message, 'error');
      showToast(result.message, 'error');
    }
  });
}

function bindTablistEvents() {
  const tablist = document.querySelector('.nav-tabs[role="tablist"]');
  if (!tablist) {
    return;
  }

  tablist.addEventListener('keydown', (event) => {
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    if (tabs.length === 0) {
      return;
    }
    const currentIndex = tabs.indexOf(document.activeElement);
    if (currentIndex === -1) {
      return;
    }

    let nextIndex = -1;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex === -1) {
      return;
    }

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    if (nextTab.dataset.view) {
      store.setActiveView(nextTab.dataset.view);
    }
    nextTab.focus({ preventScroll: true });
  });
}

function bindCheckoutEvents() {
  const checkoutForm = document.getElementById('checkout-form');
  if (!checkoutForm) {
    return;
  }

  checkoutForm.addEventListener('focusout', (event) => {
    const target = event.target;
    if (
      (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) &&
      CHECKOUT_FIELDS.includes(target.name) &&
      target.type !== 'radio'
    ) {
      const error = validateCheckoutField(target.name, target.value);
      setCheckoutFieldError(checkoutForm, target.name, error);
    }
  });

  checkoutForm.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
      return;
    }

    if (target instanceof HTMLInputElement && target.name === 'phone') {
      target.value = target.value.replace(/\D/g, '').slice(0, 10);
    }

    if (target.classList.contains('is-invalid') && CHECKOUT_FIELDS.includes(target.name)) {
      const error = validateCheckoutField(target.name, target.value);
      setCheckoutFieldError(checkoutForm, target.name, error);
    }
  });

  checkoutForm.addEventListener('change', (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.name === 'paymentMethod') {
      const error = validateCheckoutField('paymentMethod', target.value);
      setCheckoutFieldError(checkoutForm, 'paymentMethod', error);
    }
  });

  checkoutForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const values = getCheckoutFormValues(checkoutForm);
    const result = store.placeOrder(values);

    if (!result.ok) {
      clearCheckoutErrors(checkoutForm);
      if (result.errors) {
        let firstInvalidControl = null;
        for (const [fieldName, message] of Object.entries(result.errors)) {
          setCheckoutFieldError(checkoutForm, fieldName, message);
          if (!firstInvalidControl) {
            const { focusTarget } = getCheckoutFieldTargets(checkoutForm, fieldName);
            if (focusTarget) {
              firstInvalidControl = focusTarget;
            }
          }
        }
        firstInvalidControl?.focus();
      }
      showToast(result.message, 'error');
      return;
    }

    checkoutForm.reset();
    clearCheckoutErrors(checkoutForm);
    closeModal('checkout-modal');
    closeCartDrawer();
    store.setActiveView('orders');
    showToast(result.message, 'success');
  });
}

function bindGlobalInteractions() {
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    if (target.id === 'cart-backdrop') {
      closeCartDrawer();
      return;
    }

    if (target.classList.contains('modal-overlay') && target.id !== 'confirm-modal') {
      closeModal(target);
      return;
    }

    const brandLink = target.closest('#brand-logo');
    if (brandLink) {
      event.preventDefault();
      store.setActiveView('shop');
      return;
    }

    const viewTrigger = target.closest('[data-view]');
    if (viewTrigger) {
      store.setActiveView(viewTrigger.dataset.view);
      return;
    }

    const actionTrigger = target.closest('[data-action]');
    if (!actionTrigger) {
      return;
    }

    const handler = ACTION_HANDLERS[actionTrigger.dataset.action];
    if (handler) {
      handler(actionTrigger);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') {
      const activeOverlay =
        getTopmostOpenModal() ??
        (isCartDrawerOpen() ? document.getElementById('cart-drawer') : null);
      if (activeOverlay) {
        trapFocusInOverlay(activeOverlay, event);
      }
      return;
    }

    if (event.key !== 'Escape') {
      return;
    }

    const topmostModal = getTopmostOpenModal();
    if (topmostModal) {
      closeModal(topmostModal);
      return;
    }

    if (isCartDrawerOpen()) {
      closeCartDrawer();
    }
  });
}

function initApp() {
  initFeedback();
  bindTablistEvents();
  bindFilterEvents();
  bindCouponEvents();
  bindCheckoutEvents();
  bindGlobalInteractions();

  store.subscribe(renderApp);
  renderApp();
}

initApp();
