# CartCraft — Smart Shopping Cart & Order Management System

A responsive storefront, shopping cart, and order management web application built strictly with **Semantic HTML5**, **modular CSS** (Grid, Flexbox, and CSS Custom Properties), and **Vanilla ES6+ JavaScript modules** — zero frameworks, bundlers, or external libraries.

---

## Features

- **Product Catalog & Discovery**
  - Preloaded catalog of 12 tech & desk products (`prod-1` to `prod-12`) across 4 categories (`Electronics`, `Audio`, `Accessories`, `Home & Desk`) priced in INR (`₹`).
  - Quick category filter pills (`All`, `Electronics`, `Audio`, `Accessories`, `Home & Desk`) with live per-category item counts.
  - Live search across product names and category labels (with an inline clear-search button), price-range filtering (`All Prices`, `Under ₹500`, `₹500 – ₹1,499`, `₹1,500 – ₹2,999`, `₹3,000 & Above`), and sorting (`Featured`, `Price: Low to High`, `Price: High to Low`).
  - Dynamic stock status badges (`In Stock`, `Low Stock` when `<= 5` units, and `Out of Stock` with disabled `Add to Cart` buttons).
  - Active filter counter on `Reset Filters` and one-click empty-state recovery (`Clear All Filters`).

- **Slide-Over Shopping Cart & Smart Pricing**
  - Add items, increment/decrement quantities, remove individual items, or clear the entire cart with confirmation dialogs (`#confirm-modal`).
  - Stock-aware quantity steppers (disables `+` at maximum available stock) and boot-time cart reconciliation against current inventory.
  - Live header cart badge with bounce animation and drawer item-count indicator.
  - Automatic **Tier Discounts** (highest qualifying tier applied):
    - **10% off** on subtotals `>= ₹1,000`
    - **15% off** on subtotals `>= ₹2,500`
  - **Delivery Rules**: `₹49` standard charge; **Free delivery** on subtotals `>= ₹500` (`₹0` when the cart is empty).
  - **Promo Code Support**: Apply `WELCOME100` (case-insensitive) for an extra **₹100 off** on subtotals `>= ₹1,500`, with automatic re-validation if cart totals change and automatic reset when the cart is emptied or cleared.

- **Checkout Validation & Order History**
  - Live (`focusout` / `input` / `change`) and submit-time validation for:
    - **Full Name**: required, minimum 2 characters, starts with a letter (`A-Za-z`, spaces, `.`, `'`, `-`).
    - **Email Address**: valid email format (`local@domain.tld`).
    - **Mobile Number**: 10-digit Indian mobile number starting with `6–9` (auto-strips non-digits on input).
    - **PIN Code**: 6-digit Indian PIN code starting with `1–9`.
    - **Delivery Address**: required, minimum 10 characters.
    - **Payment Method**: `UPI`, `Credit / Debit Card`, or `Cash on Delivery` (`UPI` selected by default).
  - Atomic order placement: validates form and stock, deducts purchased quantities from inventory, clears cart & applied coupon, generates a unique `ORD-YYYY-XXXX` order ID, persists state, and switches to the **Order History** tab.
  - **Order Details Modal** displaying order status (`Confirmed`), date, customer & delivery info, itemized products, and complete billing breakdown.

- **Persistence, Responsiveness & Accessibility**
  - Persists product stock levels, cart items, applied coupon, and placed orders in `localStorage` with JSON parse and schema-sanitization fallbacks.
  - Mobile-first responsive layout adapting at `640px` and `1024px` breakpoints, plus `prefers-reduced-motion` support.
  - Keyboard-accessible UI: skip-to-main link, ARIA tablist navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), `Tab` focus trapping inside active modals/drawer, `inert` background handling, `Escape` to close the topmost overlay, body scroll lock (`body.is-scroll-locked`), focus restoration, and `aria-live` status/toast notifications.

---

## Pricing & Billing Formula

All calculations are handled in [js/utils/pricing.js](js/utils/pricing.js):

```text
Total = max(0, Subtotal - TierDiscount - CouponDiscount + DeliveryCharge)
```

| Rule | Condition | Value |
| :--- | :--- | :--- |
| Tier 1 Discount | `Subtotal >= ₹1,000` | `10%` of subtotal (rounded) |
| Tier 2 Discount | `Subtotal >= ₹2,500` | `15%` of subtotal (rounded, overrides Tier 1) |
| Coupon (`WELCOME100`) | `Subtotal >= ₹1,500` | Flat `₹100` off |
| Standard Delivery | `0 < Subtotal < ₹500` | `₹49` |
| Free Delivery | `Subtotal >= ₹500` | `Free (₹0)` |

---

## Local Storage Persistence

State is managed by [js/state/store.js](js/state/store.js) and persisted via [js/utils/storage.js](js/utils/storage.js) using the following keys:

| Key | Stored Data |
| :--- | :--- |
| `cartcraft_products_v1` | Map of `productId -> remaining stock` merged over default catalog |
| `cartcraft_cart_v1` | Array of `{ productId, quantity }` cart entries |
| `cartcraft_coupon_v1` | Active applied coupon code string (removed when cleared) |
| `cartcraft_orders_v1` | Array of placed order records (newest first) |

> To reset stock levels and clear saved cart/orders during testing, clear `localStorage` in browser DevTools (`localStorage.clear()`).

---

## Project Structure

```text
Shop(30-11)/
├── index.html                  # Semantic HTML5 markup, tabs, drawer & modals
├── README.md
├── assets/
│   └── images/                 # 12 local product images (.jpg)
├── css/
│   ├── variable.css            # Design tokens (colors, spacing, typography, radii, z-index)
│   ├── base.css                # CSS reset, accessibility utilities, reduced motion & scroll lock
│   ├── layout.css              # Container, sticky header, grids, drawer, modals & breakpoints
│   └── components.css          # Cards, category chips, badges, forms, billing & toast styles
└── js/
    ├── main.js                 # App bootstrap, store subscription, focus trap & event delegation
    ├── data/
    │   └── products.js         # Initial 12-product catalog, low-stock threshold (5) & category labels
    ├── state/
    │   └── store.js            # Reactive store, filtering, cart reconciliation & atomic checkout
    ├── ui/
    │   ├── feedback.js         # Toast stack, Promise confirmation modal, focus trap & inert sync
    │   ├── renderProducts.js   # Catalog grid, category chip counts, stock badges & filter sync
    │   ├── renderCart.js       # Slide-over cart drawer, item reconciliation, coupon & billing UI
    │   └── renderOrders.js     # Order history cards, badge & order details modal
    └── utils/
        ├── pricing.js          # INR formatting, tier discounts, delivery & coupon validation
        ├── storage.js          # Safe localStorage wrappers & payload sanitization
        └── validation.js       # Checkout field & full-form validation/sanitization
```

---

## Running Locally

Because [index.html](index.html) loads [js/main.js](js/main.js) using `<script type="module">`, serve the folder over a local HTTP server (opening directly via `file://` is blocked by browser CORS rules for ES modules):

### Option 1: VS Code Live Server
1. Open this folder in VS Code.
2. Right-click [index.html](index.html) and choose **Open with Live Server**.

### Option 2: Python HTTP Server
```bash
python -m http.server 8000
```
Then open `http://localhost:8000` in your browser.

### Option 3: Node (`serve`)
```bash
npx serve .
```
