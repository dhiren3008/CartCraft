export const CATEGORY_LABELS = Object.freeze({
  electronics: 'Electronics',
  audio: 'Audio',
  accessories: 'Accessories',
  'home-desk': 'Home & Desk',
});

export const LOW_STOCK_THRESHOLD = 5;

const DEFAULT_PRODUCTS = [
  {
    id: 'prod-1',
    name: 'AeroBuds Pro Wireless Earbuds',
    category: 'audio',
    price: 1499,
    stock: 14,
    image: 'assets/images/earbuds.jpg',
    alt: 'AeroBuds Pro Wireless Earbuds',
  },
  {
    id: 'prod-2',
    name: 'KeyPulse TKL Mechanical Keyboard',
    category: 'electronics',
    price: 2799,
    stock: 8,
    image: 'assets/images/keyboard.jpg',
    alt: 'KeyPulse TKL Mechanical Keyboard',
  },
  {
    id: 'prod-3',
    name: 'LumaBar Adjustable LED Desk Lamp',
    category: 'home-desk',
    price: 899,
    stock: 3,
    image: 'assets/images/desk-lamp.jpg',
    alt: 'LumaBar Adjustable LED Desk Lamp',
  },
  {
    id: 'prod-4',
    name: 'VoltLink 100W Braided USB-C Cable',
    category: 'accessories',
    price: 399,
    stock: 20,
    image: 'assets/images/usbc-cable.jpg',
    alt: 'VoltLink 100W Braided USB-C Cable',
  },
  {
    id: 'prod-5',
    name: 'ErgoRise Aluminum Laptop Stand',
    category: 'home-desk',
    price: 1199,
    stock: 6,
    image: 'assets/images/laptop-stand.jpg',
    alt: 'ErgoRise Aluminum Laptop Stand',
  },
  {
    id: 'prod-6',
    name: 'ClarityCam 4K USB Webcam',
    category: 'electronics',
    price: 3499,
    stock: 0,
    image: 'assets/images/webcam.jpg',
    alt: 'ClarityCam 4K USB Webcam',
  },
  {
    id: 'prod-7',
    name: 'SoundCore Mini Bluetooth Speaker',
    category: 'audio',
    price: 1799,
    stock: 9,
    image: 'assets/images/bluetooth-speaker.jpg',
    alt: 'SoundCore Mini Bluetooth Speaker',
  },
  {
    id: 'prod-8',
    name: 'StudioWave ANC Over-Ear Headphones',
    category: 'audio',
    price: 3999,
    stock: 4,
    image: 'assets/images/headphones.jpg',
    alt: 'StudioWave ANC Over-Ear Headphones',
  },
  {
    id: 'prod-9',
    name: 'GlidePro Felt Desk Mat',
    category: 'accessories',
    price: 449,
    stock: 16,
    image: 'assets/images/desk-mat.jpg',
    alt: 'GlidePro Felt Desk Mat',
  },
  {
    id: 'prod-10',
    name: 'PortHub 7-in-1 USB-C Hub',
    category: 'accessories',
    price: 1899,
    stock: 11,
    image: 'assets/images/usbc-hub.jpg',
    alt: 'PortHub 7-in-1 USB-C Hub',
  },
  {
    id: 'prod-11',
    name: 'SwiftClick Ergonomic Wireless Mouse',
    category: 'electronics',
    price: 1299,
    stock: 12,
    image: 'assets/images/wireless-mouse.jpg',
    alt: 'SwiftClick Ergonomic Wireless Mouse',
  },
  {
    id: 'prod-12',
    name: 'MagCharge Qi2 Wireless Charging Pad',
    category: 'home-desk',
    price: 499,
    stock: 5,
    image: 'assets/images/charging-pad.jpg',
    alt: 'MagCharge Qi2 Wireless Charging Pad',
  },
  
];

export function getInitialProducts() {
  return DEFAULT_PRODUCTS.map((product) => ({ ...product }));
}

export function getCategoryLabel(category) {
  return CATEGORY_LABELS[category] ?? category;
}
