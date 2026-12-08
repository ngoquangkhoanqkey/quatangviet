import { z } from 'zod';
import { stringValue } from '../utils/text.js';
import { issuesByField } from './contact.js';
import { maxCartQuantity } from '../services/cart.js';

const schema = z.object({
  full_name: z.string().min(2, 'Nhập họ và tên.').max(120, 'Họ tên tối đa 120 ký tự.'),
  phone: z.string().regex(/^\+?[0-9 ().-]{7,31}$/, 'Nhập số điện thoại hợp lệ.')
    .refine(value => value.replace(/\D/g, '').length >= 7, 'Nhập số điện thoại hợp lệ.'),
  email: z.union([z.literal(''), z.email('Nhập địa chỉ email hợp lệ.').max(254, 'Email tối đa 254 ký tự.')]),
  shipping_address: z.string().min(8, 'Nhập địa chỉ giao hàng đầy đủ.').max(350, 'Địa chỉ tối đa 350 ký tự.'),
  customer_note: z.string().max(1000, 'Ghi chú tối đa 1.000 ký tự.')
});

export function validateCheckout(body) {
  const values = Object.fromEntries(Object.keys(schema.shape).map(field => [field, stringValue(body[field])]));
  const result = schema.safeParse(values);
  return { values, errors:result.success ? {} : issuesByField(result.error) };
}

export function cartQuantity(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d?$/.test(raw) || Number(raw) > maxCartQuantity) return null;
  return Number(raw);
}
