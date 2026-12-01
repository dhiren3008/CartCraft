import { formatCurrency } from '../utils/pricing.js';
import { openModal } from './feedback.js';

const PAYMENT_LABELS = Object.freeze({
  upi: 'UPI',
  card: 'Credit / Debit Card',
  cod: 'Cash on Delivery',
});

const ORDER_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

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

function formatOrderDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }
  return ORDER_DATE_FORMATTER.format(date);
}

function formatItemsSummary(items = []) {
  const totalQty = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
  const noun = totalQty === 1 ? 'item' : 'items';

  if (items.length === 0) {
    return `0 items`;
  }

  const previewNames = items.slice(0, 2).map((item) => item.name);
  const extraCount = items.length - previewNames.length;
  const suffix = extraCount > 0 ? `, +${extraCount} more` : '';

  return `${totalQty} ${noun} (${previewNames.join(', ')}${suffix})`;
}

function createOrderCard(order) {
  const card = createElement('article', 'order-card');
  card.dataset.orderId = order.id;

  // Left side: order ID, status pill, date, and items summary
  const main = createElement('div', 'order-card__main');
  const header = createElement('div', 'order-card__header');
  const idHeading = createElement('h2', 'order-card__id', `Order #${order.id}`);
  const statusBadge = createElement('span', 'badge badge--success', order.status || 'Confirmed');
  header.append(idHeading, statusBadge);

  const meta = createElement('p', 'order-card__meta');
  const dateSpan = createElement('span', '', `Placed on ${formatOrderDate(order.createdAt)}`);
  const bullet = createElement('span', '', '•');
  bullet.setAttribute('aria-hidden', 'true');
  const itemsSpan = createElement('span', '', formatItemsSummary(order.items));
  meta.append(dateSpan, bullet, itemsSpan);

  main.append(header, meta);

  // Right side: total paid and details trigger button
  const actions = createElement('div', 'order-card__actions');
  const totalWrap = createElement('div', 'order-card__total');
  const totalLabel = createElement('span', 'order-card__total-label', 'Total Paid');
  const totalValue = createElement(
    'strong',
    'order-card__total-value',
    formatCurrency(order.billing?.total ?? 0)
  );
  totalWrap.append(totalLabel, totalValue);

  const detailsBtn = createElement('button', 'btn btn--secondary', 'View Details');
  detailsBtn.type = 'button';
  detailsBtn.dataset.action = 'view-order-details';
  detailsBtn.dataset.orderId = order.id;

  actions.append(totalWrap, detailsBtn);
  card.append(main, actions);

  return card;
}

function createDetailEntry(label, value, isFullWidth = false) {
  const wrapper = createElement('div', isFullWidth ? 'details-grid__full' : '');
  const dt = createElement('dt', '', label);
  const dd = createElement('dd', '', value);
  wrapper.append(dt, dd);
  return wrapper;
}

function createBillingRow(label, value, modifierClass = '') {
  const row = createElement('div', modifierClass ? `billing-row ${modifierClass}` : 'billing-row');
  const dt = createElement('dt', '', label);
  const dd = createElement('dd', '', value);
  row.append(dt, dd);
  return row;
}

function updateOrdersBadge(count) {
  const badge = document.getElementById('orders-count-badge');
  if (!badge) {
    return;
  }
  badge.textContent = String(count);
  badge.dataset.ordersCount = String(count);
}

/**
 * Renders the Order History badge, empty state, and placed order cards.
 */
export function renderOrders(orders = []) {
  const listEl = document.getElementById('orders-list');
  const emptyState = document.getElementById('orders-empty-state');

  updateOrdersBadge(orders.length);

  if (!listEl || !emptyState) {
    return;
  }

  if (orders.length === 0) {
    listEl.replaceChildren();
    listEl.hidden = true;
    emptyState.hidden = false;
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const order of orders) {
    fragment.appendChild(createOrderCard(order));
  }

  listEl.replaceChildren(fragment);
  listEl.hidden = false;
  emptyState.hidden = true;
}

/**
 * Populates #order-details-modal with a specific order and opens it.
 */
export function openOrderDetailsModal(order) {
  if (!order) {
    return false;
  }

  const orderIdEl = document.getElementById('modal-order-id');
  const orderStatusEl = document.getElementById('modal-order-status');
  const orderDateEl = document.getElementById('modal-order-date');
  const customerGrid = document.getElementById('modal-order-customer');
  const itemsList = document.getElementById('modal-order-items');
  const billingList = document.getElementById('modal-order-billing');

  if (orderIdEl) {
    orderIdEl.textContent = `#${order.id}`;
  }
  if (orderStatusEl) {
    orderStatusEl.textContent = order.status || 'Confirmed';
  }
  if (orderDateEl) {
    orderDateEl.textContent = `Placed on ${formatOrderDate(order.createdAt)}`;
  }

  if (customerGrid) {
    const {
      fullName = '—',
      email = '—',
      phone = '—',
      pincode = '',
      address = '—',
      paymentMethod = '',
    } = order.customer ?? {};

    const paymentLabel = PAYMENT_LABELS[paymentMethod] ?? paymentMethod.toUpperCase();
    const fullAddress = pincode ? `${address} – ${pincode}` : address;

    customerGrid.replaceChildren(
      createDetailEntry('Name', fullName),
      createDetailEntry('Email', email),
      createDetailEntry('Mobile', phone),
      createDetailEntry('Payment', paymentLabel || '—'),
      createDetailEntry('Address', fullAddress, true)
    );
  }

  if (itemsList) {
    const itemRows = (order.items ?? []).map((item) => {
      const li = createElement('li', 'order-item-row');
      const nameSpan = createElement('span', '', `${item.name} × ${item.quantity}`);
      const totalStrong = createElement('strong', '', formatCurrency(item.lineTotal));
      li.append(nameSpan, totalStrong);
      return li;
    });
    itemsList.replaceChildren(...itemRows);
  }

  if (billingList) {
    const billing = order.billing ?? {};
    const tierLabel = billing.tierDiscountLabel
      ? `Tier Discount (${billing.tierDiscountLabel})`
      : 'Tier Discount';
    const couponLabel = billing.couponCode
      ? `Coupon Discount (${billing.couponCode})`
      : 'Coupon Discount';

    const rows = [
      createBillingRow('Subtotal', formatCurrency(billing.subtotal ?? 0)),
      createBillingRow(
        tierLabel,
        billing.tierDiscount > 0 ? formatCurrency(-billing.tierDiscount) : formatCurrency(0),
        'billing-row--discount'
      ),
      createBillingRow(
        couponLabel,
        billing.couponDiscount > 0 ? formatCurrency(-billing.couponDiscount) : formatCurrency(0),
        'billing-row--discount'
      ),
      createBillingRow(
        'Delivery Charge',
        billing.isFreeDelivery ? 'Free' : formatCurrency(billing.deliveryCharge ?? 0)
      ),
      createBillingRow('Total Paid', formatCurrency(billing.total ?? 0), 'billing-row--total'),
    ];

    billingList.replaceChildren(...rows);
  }

  return openModal('order-details-modal');
}
