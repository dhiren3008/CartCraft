import {
  loadProducts,
  saveProducts,
  loadCart,
  saveCart,
  loadAppliedCoupon,
  saveAppliedCoupon,
  loadOrders,
  saveOrders,
} from '../utils/storage.js';
import {
  calculateSubtotal,
  calculateBillingSummary,
  validateCoupon,
} from '../utils/pricing.js';
import { validateCheckoutForm } from '../utils/validation.js';
import { getCategoryLabel } from '../data/products.js';

const VALID_VIEWS = new Set(['shop', 'orders']);

const DEFAULT_FILTERS = Object.freeze({
  search: '',
  category: 'all',
  priceRange: 'all',
  sort: 'default',
});

const FILTER_KEYS = Object.freeze(Object.keys(DEFAULT_FILTERS));

const PRICE_RANGES = Object.freeze({
  all: Object.freeze({ min: 0, max: Infinity }),
  '0-499': Object.freeze({ min: 0, max: 499 }),
  '500-1499': Object.freeze({ min: 500, max: 1499 }),
  '1500-2999': Object.freeze({ min: 1500, max: 2999 }),
  '3000-plus': Object.freeze({ min: 3000, max: Infinity }),
});

const SORT_COMPARATORS = Object.freeze({
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
});

const FILTER_NORMALIZERS = Object.freeze({
  search: (value) => String(value ?? ''),
  category: (value) => String(value ?? 'all'),
  priceRange: (value) => {
    const key = String(value ?? 'all');
    return Object.hasOwn(PRICE_RANGES, key) ? key : 'all';
  },
  sort: (value) => String(value ?? 'default'),
});

function filtersEqual(first, second) {
  return FILTER_KEYS.every((key) => first[key] === second[key]);
}

function cloneOrder(order) {
  if (!order) {
    return null;
  }

  return {
    ...order,
    customer: order.customer ? { ...order.customer } : {},
    billing: { ...order.billing },
    items: order.items.map((item) => ({ ...item })),
  };
}

function validateStockAvailability(product, requestedQty) {
  if (!product) {
    return { ok: false, message: 'Product not found.' };
  }
  if (product.stock <= 0) {
    return { ok: false, message: `${product.name} is currently out of stock.` };
  }
  if (requestedQty > product.stock) {
    return {
      ok: false,
      message: `Only ${product.stock} unit(s) of ${product.name} available in stock.`,
    };
  }
  return { ok: true };
}

/**
 * Creates an isolated CartCraft state store backed by localStorage.
 */
export function createStore() {
  const listeners = new Set();

  const state = {
    products: loadProducts(),
    cart: [],
    appliedCoupon: loadAppliedCoupon(),
    orders: loadOrders(),
    filters: { ...DEFAULT_FILTERS },
    activeView: 'shop',
  };

  function findProduct(productId) {
    return state.products.find((product) => product.id === productId) ?? null;
  }

  function reconcileCart(rawCart) {
    const productMap = new Map(state.products.map((product) => [product.id, product]));
    const seenIds = new Set();
    const cleanedCart = [];
    let changed = false;

    for (const item of rawCart) {
      if (!item || seenIds.has(item.productId) || !Number.isInteger(item.quantity) || item.quantity <= 0) {
        changed = true;
        continue;
      }

      const product = productMap.get(item.productId);
      if (!product || product.stock <= 0) {
        changed = true;
        continue;
      }

      const clampedQuantity = Math.min(item.quantity, product.stock);
      if (clampedQuantity !== item.quantity) {
        changed = true;
      }

      seenIds.add(product.id);
      cleanedCart.push({ productId: product.id, quantity: clampedQuantity });
    }

    return { cart: cleanedCart, changed };
  }

  function syncCouponWithCart(forceClear = false) {
    if ((forceClear || state.cart.length === 0) && state.appliedCoupon) {
      state.appliedCoupon = '';
      saveAppliedCoupon('');
    }
  }

  function commitCart({ clearCoupon = false } = {}) {
    syncCouponWithCart(clearCoupon);
    saveCart(state.cart);
    notify();
  }

  const hydratedCart = reconcileCart(loadCart());
  state.cart = hydratedCart.cart;
  if (hydratedCart.changed) {
    saveCart(state.cart);
  }
  syncCouponWithCart();

  function notify() {
    for (const listener of listeners) {
      listener();
    }
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') {
      return () => {};
    }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function getProducts() {
    return state.products.map((product) => ({ ...product }));
  }

  function getFilters() {
    return { ...state.filters };
  }

  function getActiveView() {
    return state.activeView;
  }

  function getAppliedCoupon() {
    return state.appliedCoupon;
  }

  function getFilteredProducts() {
    const searchTerm = state.filters.search.trim().toLowerCase();
    const { category, priceRange, sort } = state.filters;
    const { min, max } = PRICE_RANGES[priceRange] ?? PRICE_RANGES.all;

    const filtered = state.products.filter((product) => {
      if (searchTerm) {
        const matchesName = product.name.toLowerCase().includes(searchTerm);
        const matchesCategory = getCategoryLabel(product.category).toLowerCase().includes(searchTerm);
        if (!matchesName && !matchesCategory) {
          return false;
        }
      }
      if (category !== 'all' && product.category !== category) {
        return false;
      }
      return product.price >= min && product.price <= max;
    });

    const comparator = SORT_COMPARATORS[sort];
    if (comparator) {
      filtered.sort(comparator);
    }

    return filtered.map((product) => ({ ...product }));
  }

  function getCartDetailedItems() {
    return state.cart.reduce((items, cartItem) => {
      const product = findProduct(cartItem.productId);
      if (!product) {
        return items;
      }

      items.push({
        productId: product.id,
        name: product.name,
        category: product.category,
        price: product.price,
        stock: product.stock,
        image: product.image,
        alt: product.alt,
        quantity: cartItem.quantity,
        lineTotal: product.price * cartItem.quantity,
      });
      return items;
    }, []);
  }

  function getCartCount() {
    return state.cart.reduce((total, item) => total + item.quantity, 0);
  }

  function getBillingSummary() {
    return calculateBillingSummary(getCartDetailedItems(), state.appliedCoupon);
  }

  function getOrders() {
    return state.orders.map(cloneOrder);
  }

  function getOrderById(orderId) {
    return cloneOrder(state.orders.find((order) => order.id === orderId) ?? null);
  }

  function setActiveView(view) {
    if (!VALID_VIEWS.has(view) || state.activeView === view) {
      return false;
    }

    state.activeView = view;
    notify();
    return true;
  }

  function setFilters(partialFilters = {}) {
    if (!partialFilters || typeof partialFilters !== 'object' || Array.isArray(partialFilters)) {
      return;
    }

    const nextFilters = { ...state.filters };
    for (const key of FILTER_KEYS) {
      if (key in partialFilters) {
        nextFilters[key] = FILTER_NORMALIZERS[key](partialFilters[key]);
      }
    }

    if (filtersEqual(nextFilters, state.filters)) {
      return;
    }

    state.filters = nextFilters;
    notify();
  }

  function resetFilters() {
    if (filtersEqual(state.filters, DEFAULT_FILTERS)) {
      return;
    }

    state.filters = { ...DEFAULT_FILTERS };
    notify();
  }

  function addToCart(productId, quantity = 1) {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return { ok: false, message: 'Quantity must be a positive whole number.' };
    }

    const product = findProduct(productId);
    const existingItem = state.cart.find((item) => item.productId === product?.id);
    const nextQty = (existingItem ? existingItem.quantity : 0) + quantity;

    const stockCheck = validateStockAvailability(product, nextQty);
    if (!stockCheck.ok) {
      return stockCheck;
    }

    if (existingItem) {
      existingItem.quantity = nextQty;
    } else {
      state.cart.push({ productId: product.id, quantity: nextQty });
    }

    commitCart();
    return {
      ok: true,
      message: `${product.name} added to cart.`,
      quantity: nextQty,
    };
  }

  function updateCartQuantity(productId, nextQuantity) {
    if (!Number.isInteger(nextQuantity)) {
      return { ok: false, message: 'Quantity must be a whole number.' };
    }
    if (nextQuantity <= 0) {
      return removeFromCart(productId);
    }

    const product = findProduct(productId);
    const cartItem = state.cart.find((item) => item.productId === productId);
    if (!product || !cartItem) {
      return { ok: false, message: 'Item not found in cart.' };
    }

    const stockCheck = validateStockAvailability(product, nextQuantity);
    if (!stockCheck.ok) {
      return stockCheck;
    }

    if (cartItem.quantity === nextQuantity) {
      return { ok: true };
    }

    cartItem.quantity = nextQuantity;
    commitCart();
    return { ok: true };
  }

  function removeFromCart(productId) {
    const exists = state.cart.some((item) => item.productId === productId);
    if (!exists) {
      return { ok: false, message: 'Item not found in cart.' };
    }

    const product = findProduct(productId);
    state.cart = state.cart.filter((item) => item.productId !== productId);
    commitCart();

    return {
      ok: true,
      message: product ? `${product.name} removed from cart.` : 'Item removed from cart.',
    };
  }

  function clearCart() {
    if (state.cart.length === 0 && !state.appliedCoupon) {
      return { ok: true };
    }

    state.cart = [];
    commitCart({ clearCoupon: true });
    return { ok: true, message: 'Cart cleared.' };
  }

  function applyCoupon(rawCode) {
    const subtotal = calculateSubtotal(getCartDetailedItems());
    const result = validateCoupon(rawCode, subtotal);

    if (!result.valid) {
      return { ok: false, message: result.message, couponStatus: result };
    }

    state.appliedCoupon = result.code;
    saveAppliedCoupon(result.code);
    notify();

    return { ok: true, message: result.message, couponStatus: result };
  }

  function generateOrderId() {
    const year = new Date().getFullYear();
    let candidate = '';

    do {
      const suffix = Math.floor(1000 + Math.random() * 9000);
      candidate = `ORD-${year}-${suffix}`;
    } while (state.orders.some((order) => order.id === candidate));

    return candidate;
  }

  function placeOrder(customerValues = {}) {
    const cartItems = getCartDetailedItems();
    if (cartItems.length === 0) {
      return { ok: false, message: 'Your cart is empty.' };
    }

    const validation = validateCheckoutForm(customerValues);
    if (!validation.isValid) {
      return {
        ok: false,
        errors: validation.errors,
        message: 'Please fix the highlighted checkout fields.',
      };
    }

    const quantityByProductId = new Map();
    for (const item of cartItems) {
      const stockCheck = validateStockAvailability(findProduct(item.productId), item.quantity);
      if (!stockCheck.ok) {
        return stockCheck;
      }
      quantityByProductId.set(item.productId, item.quantity);
    }

    const order = {
      id: generateOrderId(),
      createdAt: new Date().toISOString(),
      status: 'Confirmed',
      customer: validation.sanitized,
      items: cartItems.map(({ productId, name, price, quantity, lineTotal }) => ({
        productId,
        name,
        price,
        quantity,
        lineTotal,
      })),
      billing: getBillingSummary(),
    };

    state.products = state.products.map((product) => {
      const purchasedQty = quantityByProductId.get(product.id) ?? 0;
      return purchasedQty > 0
        ? { ...product, stock: product.stock - purchasedQty }
        : product;
    });

    state.orders = [order, ...state.orders];
    state.cart = [];
    syncCouponWithCart(true);

    saveProducts(state.products);
    saveOrders(state.orders);
    saveCart(state.cart);
    notify();

    return {
      ok: true,
      order,
      message: `Order #${order.id} placed successfully!`,
    };
  }

  return Object.freeze({
    subscribe,
    getProducts,
    getFilters,
    getActiveView,
    getAppliedCoupon,
    getFilteredProducts,
    getCartDetailedItems,
    getCartCount,
    getBillingSummary,
    getOrders,
    getOrderById,
    setActiveView,
    setFilters,
    resetFilters,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    applyCoupon,
    placeOrder,
  });
}

export const store = createStore();
