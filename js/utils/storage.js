import { getInitialProducts } from '../data/products.js';

export const STORAGE_KEYS = Object.freeze({
    PRODUCTS: 'cartcraft_products_v1',
    CART: 'cartcraft_cart_v1',
    COUPON: 'cartcraft_coupon_v1',
    ORDERS: 'cartcraft_orders_v1'
});

function readFromStorage(key, fallback){
    try {
        const raw = localStorage.getItem(key);
        if (raw === null){
            return fallback;
        }

        const parsed = JSON.parse(raw);
        if (parsed === null || parsed === undefined) {
            return fallback;
        }

        return parsed;
    } catch{
        return fallback;
    }
}

function writeToStorage(key, value){
    try {
        const serialized = JSON.stringify(value);
        localStorage.setItem(key, serialized);
        return true;
    } catch (error) {
        console.warn(`Failed to save "${key}" to localStorage:`, error);
        return false;
    }
}

function removeFromStorage(key){
    try {
        localStorage.removeItem(key);
    } catch (error) {
        console.warn(`Failed to remove "${key}" from localStorage:`, error);
    }
}

export function saveProducts(products) {
    if (!Array.isArray(products)) {
        return false;
    }

    const stockMap = {};
    for (const product of products) {
        if (
            product &&
            typeof product.id === 'string' &&
            Number.isInteger(product.stock) &&
            product.stock >= 0
        ) {
            stockMap[product.id] = product.stock;
        }
    }

    return writeToStorage(STORAGE_KEYS.PRODUCTS, stockMap);
}

export function loadProducts() {
    const defaults = getInitialProducts();
    const savedStockMap = readFromStorage(STORAGE_KEYS.PRODUCTS, null);

    if (!savedStockMap || typeof savedStockMap !== 'object' || Array.isArray(savedStockMap)) {
        return defaults;
    }

    return defaults.map((product) => {
        const savedStock = savedStockMap[product.id];
        if (Number.isInteger(savedStock) && savedStock >= 0) {
            return { ...product, stock: savedStock };
        }
        return product;
    });
}

function sanitizeCartItems(items) {
    if (!Array.isArray(items)) {
        return [];
    }

    return items
        .filter(
            (item) =>
                item &&
                typeof item.productId === 'string' &&
                item.productId.trim().length > 0 &&
                Number.isInteger(item.quantity) &&
                item.quantity > 0
        )
        .map((item) => ({
            productId: item.productId.trim(),
            quantity: item.quantity,
        }));
}

export function saveCart(cartItems) {
    if (!Array.isArray(cartItems)) {
        return false;
    }

    return writeToStorage(STORAGE_KEYS.CART, sanitizeCartItems(cartItems));
}

export function loadCart() {
    const saved = readFromStorage(STORAGE_KEYS.CART, []);
    return sanitizeCartItems(saved);
}

export function saveAppliedCoupon(couponCode) {
    const normalized = String(couponCode ?? '').trim().toUpperCase();
    if (!normalized) {
        removeFromStorage(STORAGE_KEYS.COUPON);
        return true;
    }
    return writeToStorage(STORAGE_KEYS.COUPON, normalized);
}

export function loadAppliedCoupon() {
    const saved = readFromStorage(STORAGE_KEYS.COUPON, '');
    if (typeof saved !== 'string') {
        return '';
    }
    return saved.trim().toUpperCase();
}

export function saveOrders(orders) {
    if (!Array.isArray(orders)) {
        return false;
    }

    return writeToStorage(STORAGE_KEYS.ORDERS, orders);
}

export function loadOrders() {
    const saved = readFromStorage(STORAGE_KEYS.ORDERS, []);
    if (!Array.isArray(saved)) {
        return [];
    }

    return saved.filter(
        (order) =>
            order &&
            typeof order === 'object' &&
            !Array.isArray(order) &&
            typeof order.id === 'string' &&
            order.id.trim().length > 0 &&
            Array.isArray(order.items) &&
            order.billing &&
            typeof order.billing === 'object'
    );
}