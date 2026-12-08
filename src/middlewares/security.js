import { randomBytes, timingSafeEqual } from 'node:crypto';
import { HttpError } from '../utils/http.js';

export function formToken(req) {
  req.session.csrfToken ||= randomBytes(32).toString('hex');
  return req.session.csrfToken;
}

export function csrf(req, res, next) {
  const actual = req.body?._csrf;
  const expected = req.session?.csrfToken;
  if (typeof actual !== 'string' || !/^[a-f0-9]{64}$/.test(actual) || !expected ||
      !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))) {
    return next(new HttpError(403, 'Phiên biểu mẫu đã hết hạn. Hãy tải lại trang và thử lại.'));
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (req.session.admin) return next();
  res.redirect(303, '/admin/dang-nhap');
}
