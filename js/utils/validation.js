const VALID_PAYMENT_METHODS = new Set(['upi', 'card', 'cod']);

const NAME_PATTERN = /^[A-Za-z][A-Za-z\s.'-]*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^[6-9]\d{9}$/;
const PINCODE_PATTERN = /^[1-9]\d{5}$/;

function normalizeText(value) {
  return String(value ?? '').trim();
}

function normalizePhone(value) {
  return normalizeText(value).replace(/[\s-]+/g, '');
}

const FIELD_VALIDATORS = Object.freeze({
  fullName(value) {
    const name = normalizeText(value);
    if (!name) {
      return 'Full name is required.';
    }
    if (name.length < 2) {
      return 'Full name must be at least 2 characters.';
    }
    if (!NAME_PATTERN.test(name)) {
      return 'Please enter a valid full name.';
    }
    return '';
  },

  email(value) {
    const email = normalizeText(value);
    if (!email) {
      return 'Email address is required.';
    }
    if (!EMAIL_PATTERN.test(email)) {
      return 'Please enter a valid email address.';
    }
    return '';
  },

  phone(value) {
    const phone = normalizePhone(value);
    if (!phone) {
      return 'Mobile number is required.';
    }
    if (!PHONE_PATTERN.test(phone)) {
      return 'Enter a valid 10-digit mobile number starting with 6–9.';
    }
    return '';
  },

  pincode(value) {
    const pincode = normalizeText(value);
    if (!pincode) {
      return 'PIN code is required.';
    }
    if (!PINCODE_PATTERN.test(pincode)) {
      return 'Enter a valid 6-digit PIN code.';
    }
    return '';
  },

  address(value) {
    const address = normalizeText(value);
    if (!address) {
      return 'Delivery address is required.';
    }
    if (address.length < 10) {
      return 'Please enter a complete delivery address (at least 10 characters).';
    }
    return '';
  },

  paymentMethod(value) {
    const method = normalizeText(value).toLowerCase();
    if (!VALID_PAYMENT_METHODS.has(method)) {
      return 'Please select a valid payment method.';
    }
    return '';
  },
});

export function validateCheckoutField(fieldName, value) {
  const validator = FIELD_VALIDATORS[fieldName];
  if (!validator) {
    return '';
  }
  return validator(value);
}

export function validateCheckoutForm(formValues = {}) {
  const errors = {};

  for (const fieldName of Object.keys(FIELD_VALIDATORS)) {
    const error = validateCheckoutField(fieldName, formValues?.[fieldName]);
    if (error) {
      errors[fieldName] = error;
    }
  }

  const sanitized = {
    fullName: normalizeText(formValues?.fullName),
    email: normalizeText(formValues?.email).toLowerCase(),
    phone: normalizePhone(formValues?.phone),
    pincode: normalizeText(formValues?.pincode),
    address: normalizeText(formValues?.address),
    paymentMethod: normalizeText(formValues?.paymentMethod).toLowerCase(),
  };

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized,
  };
}
