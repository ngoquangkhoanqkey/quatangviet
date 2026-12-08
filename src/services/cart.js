import { createHash } from 'node:crypto';

export const maxCartLines = 30;
export const maxCartQuantity = 99;

export function cartCount(cart = {}) {
  return Object.values(cart).reduce((total, quantity) => total + quantity, 0);
}

export async function cartQuote(store, cart = {}, shippingFee = 0) {
  const entries = Object.entries(cart);
  const products = await store.purchasableProducts(entries.map(([id]) => Number(id)));
  const byId = new Map(products.map(product => [product.id, product]));
  const lines = entries.map(([id, quantity]) => {
    const product = byId.get(Number(id));
    return { id, quantity, product, total:product ? product.actual_price * quantity : 0 };
  });
  const subtotal = lines.reduce((total, line) => total + line.total, 0);
  const shipping = lines.length ? shippingFee : 0;
  const eligible = lines.length > 0 && lines.every(line => line.product);
  const signature = createHash('sha256').update(JSON.stringify([shipping, lines
    .map(({ id, quantity, product }) => [id, quantity, product?.actual_price])])).digest('hex');
  return { lines, subtotal, shipping, total:subtotal + shipping, eligible, signature };
}
