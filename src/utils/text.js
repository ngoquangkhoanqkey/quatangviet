const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long', timeZone: 'Asia/Ho_Chi_Minh' });

export const formatMoney = value => money.format(value);
export const sqlDate = value => value instanceof Date ? value : new Date(value.replace(' ', 'T') + 'Z');
export const formatDate = value => value ? date.format(sqlDate(value)) : '';

export function datetimeDisplay(value, withSeconds = false) {
  if (!value) return '';
  return new Date(sqlDate(value).getTime() + 25200000).toISOString().slice(0, withSeconds ? 19 : 16);
}

export const foldVietnamese = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd');

export function slugify(value) {
  return foldVietnamese(value).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function stringValue(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function localHref(value) {
  return typeof value === 'string' && /^\/(?!\/)[^\\\s\u0000-\u001f]*$/.test(value);
}

export function webHref(value) {
  if (localHref(value)) return true;
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function cloudinaryImage(value) {
  if (typeof value !== 'string' || value.length > 512) return null;
  const match = /^https:\/\/res\.cloudinary\.com\/([a-zA-Z0-9_-]+)\/image\/upload\/v\d+\/(givana\/[a-z0-9-]+)\.webp$/.exec(value);
  return match ? {cloudName:match[1],publicId:match[2]} : null;
}

export function safeImage(value) {
  return typeof value === 'string' &&
    (/^\/(?:uploads\/[a-f0-9]{32}\.webp|images\/[a-z0-9-]+\.(?:webp|png|jpg|svg))$/.test(value) ||
     Boolean(cloudinaryImage(value)));
}

export const assetUrl = value => safeImage(value) ? value : '/images/placeholder.svg';

export const mediaLabel = ({public_id,path}) =>
  public_id ? public_id.split('/').at(-1).replace(/^[a-f0-9]{32}-/,'') : path;

export function youtubeId(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return '';
    let id;
    if (url.hostname === 'youtu.be') id = url.pathname.slice(1);
    if (['www.youtube.com', 'youtube.com', 'm.youtube.com'].includes(url.hostname)) {
      id = url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)$/)?.[1];
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? id : '';
  } catch {
    return '';
  }
}
