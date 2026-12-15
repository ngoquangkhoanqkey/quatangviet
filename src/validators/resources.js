import { z } from 'zod';
import { slugify, stringValue, safeImage, webHref, youtubeId, datetimeDisplay } from '../utils/text.js';
import { cleanHtml, bodyPresent } from '../services/html.js';
import { issuesByField } from './contact.js';
import { validPassword } from '../services/password.js';
import { contactHeadingSize, isThemeColor, themeFields } from '../services/theme.js';
import { isGoogleVerification } from '../services/seo.js';

export { datetimeDisplay };

const text = (name, label, max, required = false, type = 'text') => ({ name, label, max, required, type });
const choice = (name, label, choices, fallback = Object.keys(choices)[0]) => ({ name, label, type: 'choice', choices, fallback });
const number = (name, label, max = 4294967295) => ({ name, label, max, type: 'number' });
const relation = (name, label, options, required = false) => ({ name, label, options, required, type: 'relation' });
const media = (name, label, required = false) => ({ name, label, type: 'media', required });
const checkbox = (name, label) => ({ name, label, type: 'checkbox' });
const sort = { ...number('sort_order', 'Thứ tự', 65535), fallback: 100 };
const active = choice('status', 'Trạng thái', { active: 'Hoạt động', inactive: 'Đã tắt' });
const published = choice('status', 'Trạng thái', { draft: 'Bản nháp', published: 'Đã xuất bản', hidden: 'Đã ẩn' });
const seo = [text('meta_title', 'Tiêu đề SEO', 120), text('meta_description', 'Mô tả SEO', 320, false, 'textarea')];
const slug = text('slug', 'Đường dẫn (tự tạo nếu để trống)', 190);
const description = text('description', 'Mô tả', 1200, false, 'textarea');
const title = text('title', 'Tiêu đề', 180, true);
const name = text('name', 'Tên', 120, true);
const link = text('link', 'Đường dẫn', 250, false, 'url');

export const resources = {
  products: { table: 'products', label: 'Sản phẩm', titleField: 'name', preview: true, fields: [
    text('name','Tên sản phẩm',180,true), slug, text('sku','Mã SKU',48,true),
    relation('category_id','Danh mục','categories',true), relation('brand_id','Thương hiệu','brands'),
    number('price','Giá (VND), để trống nếu cần báo giá'), number('sale_price','Giá khuyến mại (VND)'),
    media('thumbnail','Ảnh đại diện'), text('short_description','Mô tả ngắn',500,false,'textarea'),
    text('description','Mô tả chi tiết',60000,true,'rich'), checkbox('is_featured','Nổi bật'), sort, published, ...seo
  ] },
  categories: { table: 'categories', label: 'Danh mục', titleField: 'name', fields: [
    name, slug, relation('parent_id','Danh mục cha','categories'), media('image','Ảnh'), description,
    sort, checkbox('show_on_home','Hiển thị ở trang chủ'), active
  ] },
  brands: { table: 'brands', label: 'Thương hiệu', titleField: 'name', fields: [
    name, slug, media('logo','Logo'), description, sort, active
  ] },
  posts: { table: 'posts', label: 'Bài viết', titleField: 'title', preview: true, fields: [
    title, slug, relation('category_id','Danh mục bài viết','post_categories',true), media('thumbnail','Ảnh đại diện'),
    text('excerpt','Tóm tắt',500,false,'textarea'), text('content','Nội dung',60000,true,'rich'),
    { name:'published_at', label:'Lịch xuất bản (giờ Việt Nam)', type:'datetime' }, published, ...seo
  ] },
  'post-categories': { table: 'post_categories', label: 'Danh mục bài viết', titleField: 'name', fields: [name, slug, active] },
  banners: { table: 'banners', label: 'Banner', titleField: 'title', fields: [
    text('title','Tiêu đề',160,true), text('subtitle','Mô tả',300,false,'textarea'),
    media('image_desktop','Ảnh desktop',true), media('image_mobile','Ảnh mobile'), link,
    choice('position','Vị trí',{ hero:'Hero trang chủ', secondary:'Banner phụ' }), sort, active
  ] },
  collections: { table: 'collections', label: 'Bộ sưu tập', titleField: 'title', fields: [
    text('title','Tiêu đề',160,true), media('image','Ảnh'), description, link, sort, active
  ] },
  videos: { table: 'videos', label: 'Video', titleField: 'title', fields: [
    text('title','Tiêu đề',160,true), text('youtube_url','URL YouTube',250,true,'youtube'),
    media('thumbnail','Ảnh đại diện'), sort, active
  ] },
  users: { table: 'users', label: 'Tài khoản', titleField: 'name', fields: [
    text('name','Họ tên',100,true), text('email','Email',254,true,'email'),
    { name:'password', label:'Mật khẩu mới', type:'password' },
    choice('role','Quyền',{ editor:'Biên tập viên', admin:'Quản trị viên' }),
    choice('status','Trạng thái',{ active:'Hoạt động', locked:'Đã khóa' })
  ] }
};

export const settingFields = [
  text('site_name','Tên website',80,true), media('logo','Logo'), media('favicon','Favicon'),
  { ...text('home_meta_title','Tiêu đề SEO trang chủ',120), group:'seo' },
  { ...text('site_description','Mô tả SEO trang chủ',320,false,'textarea'), group:'seo' },
  { ...text('google_site_verification','Mã xác minh Google Search Console',150,false,'google-verification'), group:'seo' },
  text('hotline','Hotline',24,false,'phone'),
  text('zalo','Liên kết Zalo',250,false,'external'), text('email','Email',254,false,'email'),
  text('address','Địa chỉ',250), text('facebook','Facebook',250,false,'external'),
  text('instagram','Instagram',250,false,'external'), text('footer','Mô tả ở chân trang',350),
  text('utility_text','Thông báo trên đầu trang',120),
  text('about_title','Tiêu đề trang Giới thiệu',120),
  media('about_image','Ảnh giới thiệu'), text('about','Nội dung trang Giới thiệu',60000,false,'rich'),
  { ...text('contact_page_title','Nội dung tiêu đề chính',120), group:'contact-headings' },
  { name:'contact_page_size', label:'Cỡ chữ tiêu đề chính (px)', type:'number', ...contactHeadingSize, group:'contact-headings' },
  { name:'contact_page_color', label:'Màu chữ tiêu đề chính', type:'color', group:'contact-headings' },
  { ...text('contact_intro_title','Nội dung tiêu đề tư vấn',120), group:'contact-headings' },
  { name:'contact_intro_size', label:'Cỡ chữ tiêu đề tư vấn (px)', type:'number', ...contactHeadingSize, group:'contact-headings' },
  { name:'contact_intro_color', label:'Màu chữ tiêu đề tư vấn', type:'color', group:'contact-headings' },
  text('benefits','Ưu điểm dịch vụ trên trang chủ',1200,false,'textarea'),
  text('privacy','Chính sách bảo mật',60000,false,'rich'),
  text('returns','Chính sách đổi trả',60000,false,'rich'),
  text('ordering','Hướng dẫn đặt hàng',60000,false,'rich'),
  checkbox('show_categories','Danh mục trang chủ'), checkbox('show_collections','Bộ sưu tập'),
  checkbox('show_videos','Video'), checkbox('show_posts','Bài viết trang chủ'), checkbox('show_brands','Thương hiệu'),
  checkbox('show_consultation','Form tư vấn trên trang chủ'), checkbox('demo','Nhãn dữ liệu minh họa'),
  ...themeFields
];

function asDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
  const date = new Date(value + ':00+07:00');
  if (!Number.isFinite(date.getTime()) || +value.slice(0, 4) < 1971) return false;
  return value === datetimeDisplay(date);
}

function buildField(field, creating) {
  const { label, type, max, fallback } = field;
  const required = field.required || (type === 'password' && creating);
  const invalid = `${label} không hợp lệ.`;
  if (type === 'choice') return z.enum(Object.keys(field.choices), invalid).default(fallback);
  if (type === 'checkbox') return z.string().transform(value => value === '1' ? 1 : 0);
  if (type === 'number' || type === 'relation') {
    const min = field.min ?? (type === 'number' ? 0 : 1);
    const upper = max ?? 4294967295;
    const range = `${label} cần là số nguyên từ ${min} đến ${upper}.`;
    return z.string().refine(value => !value || /^\d+$/.test(value), invalid)
      .transform(value => value ? Number(value) : fallback ?? null)
      .pipe(z.number().int().min(min,range).max(upper,range).nullable()
        .refine(value => !required || value !== null, `Chọn ${label.toLowerCase()}.`));
  }
  let schema = z.string();
  if (required) schema = schema.min(1, `${label} là trường bắt buộc.`);
  if (max) schema = schema.max(max, `${label} tối đa ${max} ký tự.`);
  switch (type) {
    case 'color': return schema.refine(value => !value || isThemeColor(value), `${label} cần ở dạng #RRGGBB.`)
      .transform(value => value.toLowerCase());
    case 'media': return schema.refine(value => !value || safeImage(value), invalid);
    case 'google-verification': return schema.refine(value => !value || isGoogleVerification(value), 'Nhập giá trị content trong thẻ xác minh của Google.');
    case 'url': return schema.refine(value => !value || webHref(value), invalid);
    case 'external': return schema.refine(value => !value || (/^https:\/\//.test(value) && webHref(value)), invalid);
    case 'youtube': return schema.refine(value => Boolean(youtubeId(value)), 'Nhập URL YouTube hợp lệ.');
    case 'email': return schema.refine(value => !value || z.email().safeParse(value).success, invalid).transform(value => value.toLowerCase());
    case 'phone': return schema.refine(value => !value || /^\+?[0-9 ().-]{7,24}$/.test(value), invalid);
    case 'password': return schema.refine(value => !value || validPassword(value), 'Mật khẩu cần tối thiểu 12 ký tự, tối đa 72 byte UTF-8.');
    case 'rich': return schema.transform(cleanHtml).refine(value => !required || bodyPresent(value), `Nhập ${label.toLowerCase()}.`);
    case 'datetime': return schema.refine(value => !value || asDate(value), invalid)
      .transform(value => value ? new Date(value + ':00+07:00').toISOString().slice(0,19).replace('T',' ') : null);
    default: return schema;
  }
}

export function validateFields(fields, body, { creating = false, titleField } = {}) {
  const raw = Object.fromEntries(fields.map(field => [
    field.name, stringValue(body[field.name]) || (field.type === 'choice' ? field.fallback : '')
  ]));
  if ('slug' in raw) raw.slug = slugify(raw.slug || raw[titleField]);
  const schema = z.object(Object.fromEntries(fields.map(field => [
    field.name, field.name === 'slug' ? z.string().min(1, 'Đường dẫn không hợp lệ.').max(190) : buildField(field, creating)
  ])));
  const result = schema.safeParse(raw);
  const errors = result.success ? {} : issuesByField(result.error);
  if (result.success && result.data.sale_price != null &&
      (result.data.price == null || result.data.sale_price >= result.data.price)) {
    errors.sale_price = 'Giá khuyến mại phải nhỏ hơn giá gốc.';
  }
  return { values: result.success ? result.data : raw, raw, errors };
}

export function validateGallery(raw) {
  try {
    const values = JSON.parse(raw || '[]');
    const schema = z.array(z.object({
      image_path: z.string().refine(safeImage),
      alt_text: z.string().max(180),
      sort_order: z.number().int().min(0).max(65535)
    })).max(12);
    return schema.parse(values);
  } catch {
    throw new Error('Gallery chỉ nhận tối đa 12 ảnh đã tải lên và thứ tự hợp lệ.');
  }
}
