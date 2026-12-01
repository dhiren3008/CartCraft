const ALLOWED_TOAST_TYPES = new Set(['success', 'error', 'info']);
const DEFAULT_TOAST_DURATION = 3200;
const MAX_VISIBLE_TOASTS = 4;

const BACKGROUND_OVERLAY_TARGETS = '.skip-link, #site-header, .promo-strip, #main-content, .site-footer';

const FOCUSABLE_SELECTOR = [
  'button:not(:disabled)',
  '[href]',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const DEFAULT_CONFIRM_OPTIONS = Object.freeze({
  title: 'Confirm Action',
  message: 'Are you sure you want to proceed with this action?',
  confirmText: 'Confirm',
  cancelText: 'Cancel',
  variant: 'danger',
});

const lastFocusedByModal = new WeakMap();

let activeConfirmResolver = null;
let isFeedbackInitialized = false;

function getConfirmElements() {
  const modal = document.getElementById('confirm-modal');
  if (!modal) {
    return null;
  }

  return {
    modal,
    icon: document.getElementById('confirm-modal-icon'),
    title: document.getElementById('confirm-modal-title'),
    message: document.getElementById('confirm-modal-message'),
    cancelBtn: document.getElementById('confirm-cancel-btn'),
    acceptBtn: document.getElementById('confirm-accept-btn'),
  };
}

function resolveModalElement(modalOrId) {
  if (!modalOrId) {
    return null;
  }
  if (typeof modalOrId === 'string') {
    return document.getElementById(modalOrId);
  }
  return modalOrId instanceof HTMLElement ? modalOrId : null;
}

function focusElement(target) {
  if (target && typeof target.focus === 'function') {
    target.focus({ preventScroll: true });
  }
}

function hideModalAndRestoreFocus(modal) {
  if (!modal || modal.hidden) {
    return;
  }

  modal.hidden = true;
  syncScrollLock();

  const previousFocus = lastFocusedByModal.get(modal);
  lastFocusedByModal.delete(modal);

  if (previousFocus && previousFocus.isConnected) {
    focusElement(previousFocus);
  }
}

function dismissToast(toast, timerId) {
  if (timerId) {
    window.clearTimeout(timerId);
  }
  if (toast && toast.isConnected) {
    toast.remove();
  }
}

function setElementInert(element, isInert) {
  if (!(element instanceof HTMLElement)) {
    return;
  }
  element.inert = Boolean(isInert);
  element.toggleAttribute('inert', Boolean(isInert));
}

function syncOverlayAccessibility(topmostModal, isDrawerOpen) {
  const hasActiveOverlay = Boolean(topmostModal || isDrawerOpen);

  for (const target of document.querySelectorAll(BACKGROUND_OVERLAY_TARGETS)) {
    setElementInert(target, hasActiveOverlay);
  }

  const cartDrawer = document.getElementById('cart-drawer');
  if (cartDrawer) {
    setElementInert(cartDrawer, Boolean(topmostModal));
  }

  for (const modal of document.querySelectorAll('.modal-overlay')) {
    const isBackgroundModal = Boolean(topmostModal && modal !== topmostModal && !modal.hidden);
    setElementInert(modal, isBackgroundModal);
  }
}

function isElementVisible(element) {
  if (!(element instanceof HTMLElement) || element.closest('[hidden], [inert]')) {
    return false;
  }
  const style = window.getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden';
}

/**
 * Traps Tab / Shift+Tab keyboard navigation inside the currently active overlay.
 */
export function trapFocusInOverlay(overlay, event) {
  if (!overlay || event.key !== 'Tab') {
    return false;
  }

  const focusables = Array.from(overlay.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    isElementVisible
  );

  if (focusables.length === 0) {
    event.preventDefault();
    focusElement(overlay);
    return true;
  }

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;

  if (!(active instanceof HTMLElement) || !overlay.contains(active)) {
    event.preventDefault();
    focusElement(event.shiftKey ? last : first);
    return true;
  }

  if (event.shiftKey && (active === first || active === overlay)) {
    event.preventDefault();
    focusElement(last);
    return true;
  }

  if (!event.shiftKey && active === last) {
    event.preventDefault();
    focusElement(first);
    return true;
  }

  return false;
}

/**
 * Keeps body scroll lock and background inert state in sync with open overlays.
 */
export function syncScrollLock() {
  const cartDrawer = document.getElementById('cart-drawer');
  const isDrawerOpen = Boolean(
    cartDrawer && !cartDrawer.hidden && cartDrawer.classList.contains('is-open')
  );
  const topmostModal = getTopmostOpenModal();
  const hasOpenModal = Boolean(topmostModal);

  syncOverlayAccessibility(topmostModal, isDrawerOpen);

  document.body.classList.toggle(
    'is-scroll-locked',
    isDrawerOpen || hasOpenModal
  );
}

/**
 * Returns the topmost visible modal overlay in DOM stacking order, or null.
 */
export function getTopmostOpenModal() {
  const openModals = Array.from(document.querySelectorAll('.modal-overlay:not([hidden])'));
  return openModals.length > 0 ? openModals[openModals.length - 1] : null;
}

/**
 * Opens a modal overlay, locks background scroll, and moves focus inside.
 */
export function openModal(modalOrId, initialFocusTarget = null) {
  const modal = resolveModalElement(modalOrId);
  if (!modal) {
    return false;
  }

  const activeElement = document.activeElement;
  if (activeElement instanceof HTMLElement && !modal.contains(activeElement)) {
    lastFocusedByModal.set(modal, activeElement);
  }

  modal.hidden = false;
  syncScrollLock();

  const focusTarget =
    (initialFocusTarget instanceof HTMLElement && modal.contains(initialFocusTarget)
      ? initialFocusTarget
      : null) ?? modal.querySelector(FOCUSABLE_SELECTOR);

  focusElement(focusTarget);
  return true;
}

/**
 * Closes a modal overlay, updates scroll lock, and restores previous focus.
 */
export function closeModal(modalOrId) {
  const modal = resolveModalElement(modalOrId);
  if (!modal || modal.hidden) {
    return false;
  }

  if (modal.id === 'confirm-modal' && activeConfirmResolver) {
    resolveConfirm(false);
    return true;
  }

  hideModalAndRestoreFocus(modal);
  return true;
}

/**
 * Resolves the active confirmation dialog Promise and closes the dialog.
 */
function resolveConfirm(confirmed) {
  const resolver = activeConfirmResolver;
  activeConfirmResolver = null;

  const confirmModal = document.getElementById('confirm-modal');
  hideModalAndRestoreFocus(confirmModal);

  if (resolver) {
    resolver(Boolean(confirmed));
  }
}

/**
 * Opens the confirmation dialog and resolves true (Confirm) or false (Cancel/Dismiss).
 */
export function confirmAction(options = {}) {
  initFeedback();

  const elements = getConfirmElements();
  if (!elements) {
    return Promise.resolve(false);
  }

  if (activeConfirmResolver) {
    resolveConfirm(false);
  }

  const settings = { ...DEFAULT_CONFIRM_OPTIONS, ...options };
  const isPrimary = settings.variant === 'primary';
  const buttonVariant = isPrimary ? 'btn--primary' : 'btn--danger';
  const iconVariant = isPrimary ? 'confirm-dialog__icon--primary' : 'confirm-dialog__icon--danger';

  if (elements.icon) {
    elements.icon.classList.remove('confirm-dialog__icon--danger', 'confirm-dialog__icon--primary');
    elements.icon.classList.add(iconVariant);
  }

  if (elements.title) {
    elements.title.textContent = settings.title;
  }
  if (elements.message) {
    elements.message.textContent = settings.message;
  }
  if (elements.cancelBtn) {
    elements.cancelBtn.textContent = settings.cancelText;
  }
  if (elements.acceptBtn) {
    elements.acceptBtn.textContent = settings.confirmText;
    elements.acceptBtn.classList.remove('btn--danger', 'btn--primary');
    elements.acceptBtn.classList.add(buttonVariant);
  }

  openModal(elements.modal, elements.cancelBtn);

  return new Promise((resolve) => {
    activeConfirmResolver = resolve;
  });
}

/**
 * Displays an auto-dismissing toast notification inside #toast-container.
 */
export function showToast(message, type = 'info', duration = DEFAULT_TOAST_DURATION) {
  const container = document.getElementById('toast-container');
  const trimmedMessage = String(message ?? '').trim();

  if (!container || !trimmedMessage) {
    return () => {};
  }

  const safeType = ALLOWED_TOAST_TYPES.has(type) ? type : 'info';

  while (container.children.length >= MAX_VISIBLE_TOASTS) {
    container.firstElementChild?.remove();
  }

  const toast = document.createElement('div');
  toast.className = `toast toast--${safeType}`;
  toast.setAttribute('role', safeType === 'error' ? 'alert' : 'status');

  const textSpan = document.createElement('span');
  textSpan.textContent = trimmedMessage;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast__close';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.textContent = '×';

  toast.append(textSpan, closeBtn);
  container.appendChild(toast);

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const timerId = safeDuration
    ? window.setTimeout(() => dismissToast(toast, null), safeDuration)
    : null;

  closeBtn.addEventListener('click', () => dismissToast(toast, timerId), { once: true });

  return () => dismissToast(toast, timerId);
}

/**
 * Attaches click and backdrop handlers for #confirm-modal once.
 */
export function initFeedback() {
  if (isFeedbackInitialized) {
    return;
  }

  const confirmModal = document.getElementById('confirm-modal');
  if (!confirmModal) {
    return;
  }

  confirmModal.addEventListener('click', (event) => {
    if (event.target === confirmModal) {
      resolveConfirm(false);
      return;
    }

    const actionTrigger = event.target.closest('[data-action]');
    if (!actionTrigger) {
      return;
    }

    const { action } = actionTrigger.dataset;
    if (action === 'accept-confirm') {
      resolveConfirm(true);
    } else if (action === 'cancel-confirm') {
      resolveConfirm(false);
    }
  });

  isFeedbackInitialized = true;
}
