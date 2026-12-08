import { z } from 'zod';
import { stringValue } from '../utils/text.js';

export const isEmail = email => z.email().max(254).safeParse(email).success;

const schema = z.object({
  company_name: z.string().max(120, 'Tên công ty tối đa 120 ký tự.'),
  full_name: z.string().min(2, 'Nhập họ và tên.').max(120, 'Họ tên tối đa 120 ký tự.'),
  email: z.email('Nhập địa chỉ email hợp lệ.').max(254),
  phone: z.string().regex(/^\+?[0-9 ().-]{7,31}$/, 'Nhập số điện thoại hợp lệ.')
    .refine(value => value.replace(/\D/g, '').length >= 7, 'Nhập số điện thoại hợp lệ.'),
  message: z.string().min(5, 'Nhập lời nhắn, tối thiểu 5 ký tự.').max(4000, 'Lời nhắn tối đa 4.000 ký tự.')
});

export function validateContact(body) {
  const values = Object.fromEntries(Object.keys(schema.shape).map(field => [field, stringValue(body[field])]));
  const result = schema.safeParse(values);
  return { values, errors: result.success ? {} : issuesByField(result.error) };
}

export function issuesByField(error) {
  return Object.fromEntries(error.issues.map(issue => [issue.path[0], issue.message]));
}
