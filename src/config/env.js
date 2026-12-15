import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';

try { process.loadEnvFile(); }
catch (error) { if (error.code !== 'ENOENT') throw error; }

function integer(value, fallback, min, max, label) {
  const parsed = value === undefined || value === '' ? fallback : Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${label} phải là số nguyên từ ${min} đến ${max}.`);
  }
  return parsed;
}

export function databaseName(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_]{1,64}$/.test(value) ||
      /^(?:mysql|sys|information_schema|performance_schema|metrics_schema)$/i.test(value)) {
    throw new Error('Chọn DB_NAME riêng cho GIVANA, ví dụ givana.');
  }
  return value;
}

export function testDatabaseName(env = process.env) {
  const name = databaseName(env.TEST_DB_NAME);
  if (!name.endsWith('_test') || name.toLowerCase() === (env.DB_NAME || '').toLowerCase()) {
    throw new Error('TEST_DB_NAME phải kết thúc bằng _test và khác DB_NAME.');
  }
  return name;
}

export function readDatabaseConfig(env = process.env) {
  const host = env.DB_HOST?.trim();
  const user = env.DB_USER?.trim();
  if (!host || !user || !env.DB_PASSWORD) throw new Error('Cần DB_HOST, DB_USER và DB_PASSWORD trong .env.');
  if (!/^[a-zA-Z0-9.-]+$/.test(host) || isIP(host)) {
    throw new Error('DB_HOST phải là hostname TLS, không kèm protocol hoặc port.');
  }
  const ca = env.DB_TLS_CA?.trim();
  return {
    host, user, password:env.DB_PASSWORD, database:databaseName(env.DB_NAME),
    port:integer(env.DB_PORT,4000,1,65535,'DB_PORT'),
    charset:'utf8mb4', timezone:'Z', connectTimeout:10000,
    ssl:{
      minVersion:'TLSv1.2', rejectUnauthorized:true, verifyIdentity:true,
      ...(ca ? {ca:readFileSync(resolve(ca),'utf8')} : {})
    }
  };
}

export function readCloudinaryConfig(env = process.env) {
  return {
    cloudName:env.CLOUDINARY_CLOUD_NAME?.trim(),
    apiKey:env.CLOUDINARY_API_KEY?.trim(),
    apiSecret:env.CLOUDINARY_API_SECRET?.trim()
  };
}

export function readConfig(env = process.env) {
  const renderUrl = env.RENDER === 'true' ? env.RENDER_EXTERNAL_URL?.trim() : '';
  const host = env.HOST || (renderUrl ? '0.0.0.0' : '127.0.0.1');
  const port = integer(env.PORT, 3000, 0, 65535, 'PORT');
  const appUrl = new URL(env.APP_URL?.trim() || renderUrl || `http://127.0.0.1:${port}`);
  const production = env.NODE_ENV === 'production';
  const sessionSecret = env.SESSION_SECRET || '';
  if (!['http:', 'https:'].includes(appUrl.protocol) || appUrl.pathname !== '/' ||
      appUrl.username || appUrl.password || appUrl.search || appUrl.hash) {
    throw new Error('APP_URL phải là origin HTTP(S) của Givana.');
  }
  if (production && appUrl.protocol !== 'https:') throw new Error('APP_URL phải dùng HTTPS trong production.');
  // Both hosts serve the same storefront. Keep the public domain canonical for this Render service.
  const origin = production && appUrl.origin === 'https://quatangviet.onrender.com'
    ? 'https://quatangbal.vn' : appUrl.origin;
  return {
    host, port, origin, production, sessionSecret,
    checkoutShippingFee: integer(env.CHECKOUT_SHIPPING_FEE_VND, 0, 0, 4294967295, 'CHECKOUT_SHIPPING_FEE_VND'),
    trustProxy: integer(env.TRUST_PROXY, renderUrl ? 1 : 0, 0, 10, 'TRUST_PROXY'),
    legacyUploadDir:resolve(env.LEGACY_UPLOAD_DIR || 'storage/uploads'),
    cloudinary:readCloudinaryConfig(env),
    db:readDatabaseConfig(env)
  };
}
