import sanitize from 'sanitize-html';
import { safeImage, webHref } from '../utils/text.js';

export function cleanHtml(html,onImage) {
  return sanitize(html, {
    allowedTags: ['p','br','h2','h3','h4','strong','em','u','s','blockquote','pre','code',
      'ol','ul','li','a','img','span'],
    allowedAttributes: { a: ['href','rel'], img: ['src','alt','width','height','loading'], li: ['data-list'] },
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attr) => ({
        tagName, attribs: webHref(attr.href) ? { href: attr.href, rel: 'noopener noreferrer' } : {}
      }),
      img: (tagName, attr) => {
        if (!safeImage(attr.src)) return {tagName,attribs:{}};
        onImage?.(attr.src);
        return {tagName,attribs:{...attr,loading:'lazy'}};
      }
    },
    exclusiveFilter: frame => frame.tag === 'img' && !frame.attribs.src
  });
}

export function bodyPresent(html) {
  const plain = sanitize(html, { allowedTags: [], allowedAttributes: {} });
  return Boolean(plain.replace(/&nbsp;/g, ' ').trim() || /<img\s/.test(html));
}

export function htmlSummary(html, limit = 170) {
  const plain = sanitize(html.replace(/<\/(?:p|li|h[2-4]|blockquote|pre)>|<br\s*\/?>/gi, ' '), { allowedTags: [] })
    .replace(/&(amp|lt|gt);/g, (_, entity) => ({amp:'&',lt:'<',gt:'>'}[entity])).replace(/\s+/gu, ' ').trim();
  const characters = Array.from(plain);
  if (characters.length <= limit) return plain;
  const clipped = characters.slice(0, limit - 1).join('');
  const end = clipped.lastIndexOf(' ');
  return (end > limit * .75 ? clipped.slice(0,end) : clipped.trimEnd()) + '…';
}
