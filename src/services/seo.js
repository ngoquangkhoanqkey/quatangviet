import { safeImage, sqlDate, stringValue, webHref } from '../utils/text.js';

const schema = 'https://schema.org';

export function searchTitle(title, siteName) {
  const headline = title.trim().normalize('NFC');
  const name = siteName.trim().normalize('NFC');
  const subject = headline.toLocaleLowerCase('vi');
  const brand = name.toLocaleLowerCase('vi');
  if (!name || subject === brand || subject.startsWith(brand + ' ') || subject.endsWith(' ' + brand)) return headline;
  return `${headline} | ${name}`;
}

export function listingUrl(path, page, filters = {}) {
  const params = new URLSearchParams(Object.entries(filters));
  if (page > 1) params.set('page', page);
  return params.size ? `${path}?${params}` : path;
}

export function searchImage(path, origin) {
  return safeImage(path) && path !== '/images/placeholder.svg' ? new URL(path, origin).href : undefined;
}

export function searchDate(value) {
  const date = value && sqlDate(value);
  return date && Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

export const isGoogleVerification = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,150}$/.test(value);

export function publisher(site, siteName, origin) {
  return { '@type':'Organization', '@id':new URL('/#organization',origin).href, name:siteName,
    url:new URL('/',origin).href, logo:searchImage(site.logo,origin) };
}

export function homeStructured(site, siteName, origin) {
  const organization = publisher(site,siteName,origin);
  const sameAs = [site.facebook,site.instagram].filter(url => url?.startsWith('https://') && webHref(url));
  return [{ '@context':schema, '@type':'WebSite', '@id':new URL('/#website',origin).href,
    name:siteName, url:organization.url, inLanguage:'vi', publisher:{'@id':organization['@id']} },
  { '@context':schema, ...organization, telephone:stringValue(site.hotline) || undefined,
    email:stringValue(site.email) || undefined, sameAs:sameAs.length ? sameAs : undefined,
    address:site.address ? { '@type':'PostalAddress', streetAddress:site.address } : undefined }];
}
