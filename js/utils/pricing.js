export const DISCOUNT_TIERS = Object.freeze([
  Object.freeze({ minSubtotal: 2500, rate: 0.15, percent: 15, label: '15% off' }),
  Object.freeze({ minSubtotal: 1000, rate: 0.1, percent: 10, label: '10% off' }),
]);

export const FREE_DELIVERY_THRESHOLD = 500;
export const STANDARD_DELIVERY_CHARGE = 49;

export const COUPONS = Object.freeze({
  WELCOME100: Object.freeze({
    code: 'WELCOME100',
    discount: 100,
    minSubtotal: 1500,
  }),
});


export function formatCurrency(amount) {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = Math.abs(safeAmount).toLocaleString('en-IN');
  return safeAmount < 0 ? `−₹${formatted}` : `₹${formatted}`;
}


export function calculateSubtotal(items = []) {
  return items.reduce((sum, item) => {
    const price = Number(item?.price);
    const quantity = Number(item?.quantity);
    if (!Number.isFinite(price) || !Number.isFinite(quantity) || price < 0 || quantity <= 0) {
      return sum;
    }
    return sum + price * quantity;
  }, 0);
}

export function getTierDiscount(subtotal) {
  const safeSubtotal = Number.isFinite(subtotal) && subtotal > 0 ? subtotal : 0;
  const matchedTier = DISCOUNT_TIERS.find((tier) => safeSubtotal >= tier.minSubtotal);

  if (!matchedTier) {
    return {
      rate: 0,
      percent: 0,
      label: '',
      amount: 0,
    };
  }

  return {
    rate: matchedTier.rate,
    percent: matchedTier.percent,
    label: matchedTier.label,
    amount: Math.round(safeSubtotal * matchedTier.rate),
  };
}

export function getDeliveryCharge(subtotal) {
  if (!Number.isFinite(subtotal) || subtotal <= 0) {
    return 0;
  }
  return subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_CHARGE;
}

export function validateCoupon(rawCode, subtotal) {
  const code = String(rawCode ?? '').trim().toUpperCase();
  const safeSubtotal = Number.isFinite(subtotal) && subtotal > 0 ? subtotal : 0;

  if (!code) {
    return {
      valid: false,
      code: '',
      discount: 0,
      message: 'Please enter a promo code.',
    };
  }

  const coupon = COUPONS[code];
  if (!coupon) {
    return {
      valid: false,
      code,
      discount: 0,
      message: `Invalid promo code "${code}". Try WELCOME100.`,
    };
  }

  if (safeSubtotal < coupon.minSubtotal) {
    return {
      valid: false,
      code,
      discount: 0,
      message: `Code ${coupon.code} requires a subtotal of at least ${formatCurrency(coupon.minSubtotal)}.`,
    };
  }

  return {
    valid: true,
    code: coupon.code,
    discount: coupon.discount,
    message: `Code ${coupon.code} applied! Extra ${formatCurrency(coupon.discount)} off.`,
  };
}

export function calculateBillingSummary(items = [], couponCode = '') {
  const subtotal = calculateSubtotal(items);
  const tier = getTierDiscount(subtotal);
  const normalizedCode = String(couponCode ?? '').trim().toUpperCase();
  const couponStatus = normalizedCode ? validateCoupon(normalizedCode, subtotal) : null;
  const couponDiscount = couponStatus?.valid ? couponStatus.discount : 0;
  const appliedCoupon = couponStatus?.valid ? couponStatus.code : null;
  const deliveryCharge = getDeliveryCharge(subtotal);
  const total = Math.max(0, subtotal - tier.amount - couponDiscount + deliveryCharge);

  return {
    subtotal,
    tierDiscount: tier.amount,
    tierDiscountPercent: tier.percent,
    tierDiscountLabel: tier.label,
    couponCode: appliedCoupon,
    couponDiscount,
    couponStatus,
    deliveryCharge,
    isFreeDelivery: subtotal > 0 && deliveryCharge === 0,
    total,
  };
}
