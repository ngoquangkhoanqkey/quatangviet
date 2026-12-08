import { randomBytes } from 'node:crypto';
import { contains, storefront } from './storefront.js';
import { paginationSql } from '../utils/sql.js';
import { cartQuote } from '../services/cart.js';

export const orderStatuses = {
  pending:'Chờ xác nhận', confirmed:'Đã xác nhận', shipping:'Đang giao',
  completed:'Đã hoàn tất', cancelled:'Đã hủy'
};
export const orderTransitions = {
  pending:['confirmed','cancelled'], confirmed:['shipping','cancelled'],
  shipping:['completed','cancelled'], completed:[], cancelled:[]
};

export function orderModel(pool) {
  const rows = async (sql, args = []) => (await pool.execute(sql, args))[0];
  const receiptColumns = 'code,subtotal,shipping_fee,total,status,payment_status';

  async function receiptByKey(sessionHash, key) {
    const [receipt] = await rows('SELECT ' + receiptColumns + ' FROM orders WHERE checkout_key=? AND session_hash=?',
      [key,sessionHash]);
    return receipt;
  }

  async function receiptByCode(sessionHash, code) {
    const [receipt] = await rows('SELECT ' + receiptColumns + ' FROM orders WHERE code=? AND session_hash=?',
      [code,sessionHash]);
    return receipt;
  }

  async function place({ sessionHash, key, expected, cart, shippingFee, customer }) {
    const connection = await pool.getConnection();
    let duplicate;
    try {
      await connection.beginTransaction();
      const quote = await cartQuote(storefront(connection),cart,shippingFee);
      if (!quote.eligible || quote.signature !== expected) {
        await connection.rollback();
        return null;
      }
      const code = 'GV-' + randomBytes(8).toString('hex').toUpperCase();
      const { full_name, phone, email, shipping_address, customer_note } = customer;
      const [result] = await connection.execute(
        'INSERT INTO orders (code,checkout_key,session_hash,full_name,phone,email,shipping_address,customer_note,subtotal,shipping_fee,total) ' +
        'VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        [code,key,sessionHash,full_name,phone,email,shipping_address,customer_note,quote.subtotal,quote.shipping,quote.total]);
      const items = quote.lines.map(({ product, quantity }) =>
        [result.insertId,product.id,product.name,product.sku,product.actual_price,quantity]);
      await connection.execute(
        'INSERT INTO order_items (order_id,product_id,product_name,sku,unit_price,quantity) VALUES ' +
        items.map(() => '(?,?,?,?,?,?)').join(','),items.flat());
      await connection.commit();
      return { code };
    } catch (error) {
      await connection.rollback();
      if (error.code !== 'ER_DUP_ENTRY') throw error;
      duplicate = error;
    } finally {
      connection.release();
    }
    const existing = await receiptByKey(sessionHash,key);
    if (!existing) throw duplicate;
    return existing;
  }

  async function list({ search, status, limit, offset }) {
    const conditions = [];
    const args = [];
    if (status) { conditions.push('status=?'); args.push(status); }
    if (search) {
      conditions.push("(code LIKE ? ESCAPE '!' OR full_name LIKE ? ESCAPE '!' OR phone LIKE ? ESCAPE '!')");
      const pattern = contains(search);
      args.push(pattern,pattern,pattern);
    }
    const where = conditions.length ? ' WHERE ' + conditions.join(' AND ') : '';
    const [items, [count]] = await Promise.all([
      rows('SELECT id,code,full_name,phone,total,status,payment_status,created_at FROM orders' +
        where + ' ORDER BY id DESC' + paginationSql(limit,offset),args),
      rows('SELECT COUNT(*) AS total FROM orders' + where,args)
    ]);
    return { items, total:count.total };
  }

  async function detail(id) {
    const [order] = await rows('SELECT id,code,full_name,phone,email,shipping_address,customer_note,' +
      'subtotal,shipping_fee,total,status,payment_status,created_at FROM orders WHERE id=?',[id]);
    if (!order) return null;
    const items = await rows('SELECT product_id,product_name,sku,unit_price,quantity,unit_price*quantity AS line_total ' +
      'FROM order_items WHERE order_id=? ORDER BY id',[id]);
    return { order, items };
  }

  async function updateStatus(id, from, to) {
    const [result] = await pool.execute("UPDATE orders SET status=?, payment_status=IF(?='completed','paid',payment_status) " +
      'WHERE id=? AND status=?',[to,to,id,from]);
    return result.affectedRows === 1;
  }

  return { place, receiptByKey, receiptByCode, list, detail, updateStatus };
}
