import { notFound, pageNumber } from '../../utils/http.js';
import { assetUrl, localHref, stringValue, sqlDate } from '../../utils/text.js';
import { cleanHtml } from '../../services/html.js';
import { contactFormKey, validateContact, visibleContactFields } from '../../validators/contact.js';
import { formToken } from '../../middlewares/security.js';
import { contactHeadingStyle, themeStyles } from '../../services/theme.js';

const pageSize = 12;
const cartFormPage = /^\/(?:$|(?:san-pham|danh-muc|thuong-hieu)(?:\/|$)|(?:tim-kiem|gio-hang|thanh-toan)\/?$)/;
export const policies = {
  'chinh-sach-bao-mat': ['privacy','Chính sách bảo mật'],
  'chinh-sach-doi-tra': ['returns','Chính sách đổi trả'],
  'huong-dan-dat-hang': ['ordering','Hướng dẫn đặt hàng']
};

function descendants(categories, parent) {
  const ids = [parent.id];
  for (const id of ids) ids.push(...categories.filter(item => item.parent_id === id).map(item => item.id));
  return ids;
}

function schemaBreadcrumb(crumbs, origin) {
  return { '@context':'https://schema.org', '@type':'BreadcrumbList',
    itemListElement: [{ label:'Trang chủ', path:'/' }, ...crumbs]
      .map((item, index) => ({ '@type':'ListItem', position:index + 1, name:item.label,
        item: new URL(item.path, origin).href })) };
}

const sitemapPages = ['/', '/san-pham', '/bai-viet', '/gioi-thieu', '/lien-he'];
const aboutIntro = ' giới thiệu những lựa chọn quà tặng và hương vị để sẻ chia.';

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'}[c]));
}

export function storeController(model, config) {
  async function common(req, res, next) {
    const [site, categories, brands] = await Promise.all([model.settings(),model.categories(),model.brands()]);
    Object.assign(res.locals, { site, siteName:site.site_name || 'Givana', theme:themeStyles(site),
      categories, brands, search:'' });
    res.set('Cache-Control','private, no-store');
    if (cartFormPage.test(req.path) && !res.locals.path.startsWith('/admin/')) res.locals.cartCsrf = formToken(req);
    next();
  }

  async function home(req, res) {
    const { site, categories } = res.locals;
    const highlighted = categories.filter(item => item.show_on_home).slice(0, 5);
    const [data, groupItems] = await Promise.all([model.home(), model.groupedProducts(highlighted.map(item => item.id))]);
    const groups = highlighted.map(category => ({ category, products:groupItems.filter(item => item.category_id === category.id) }));
    res.render('pages/home', { title:'Quà tặng & hương vị tuyển chọn', ...data, highlighted, groups,
      benefits:(site.benefits || '').split('\n').map(line=>line.trim()).filter(Boolean).slice(0,6),
      csrf: site.show_consultation !== '0' ? formToken(req) : '',
      formFields:visibleContactFields(site[contactFormKey]), values:{}, errors:{}, sent:false });
  }

  async function catalog(req, res) {
    const { brands, categories } = res.locals;
    const cat = req.params.category ? categories.find(c => c.slug === req.params.category) : null;
    const brandPage = req.params.brand ? brands.find(b => b.slug === req.params.brand) : null;
    if ((req.params.category && !cat) || (req.params.brand && !brandPage)) throw notFound();
    const q = stringValue(req.query.q).slice(0, 100);
    const brand = brandPage?.slug ?? brands.find(b => b.slug === req.query.brand)?.slug ?? '';
    const sort = ['standard','newest','priceAsc','priceDesc'].includes(req.query.sort) ? req.query.sort : 'standard';
    const amount = value => /^\d{1,10}$/.test(stringValue(value)) && Number(value) <= 4294967295 ? Number(value) : null;
    const min = amount(req.query.min), max = amount(req.query.max);
    const validRange = min == null || max == null || min <= max;
    const page = pageNumber(req.query.page);
    const title = cat?.name || brandPage?.name || (req.path === '/tim-kiem' ? 'Tìm kiếm sản phẩm' : 'Tất cả sản phẩm');
    const result = await model.products({ categories:cat ? descendants(categories,cat) : null, brand,
      search:q, sort, min:validRange ? min : null, max:validRange ? max : null, offset:(page-1)*pageSize, count:true });
    const crumbs = [{ label:title, path:req.path }];
    const query = { q, brand, sort, min:min ?? '', max:max ?? '' };
    const pageLink = index => {
      const params = new URLSearchParams(Object.entries({ ...query, page:index }).filter(([,value]) => value !== ''));
      return req.path + '?' + params;
    };
    res.render('pages/catalog', { title, description:cat?.description || brandPage?.description, search:q, items:result.items,
      total:result.total, cat, brandPage, query, page, pages:Math.ceil(result.total/pageSize),
      children:cat ? categories.filter(item => item.parent_id === cat.id) : categories.filter(item => !item.parent_id),
      pageLink, validRange, crumbs, structured:[schemaBreadcrumb(crumbs,config.origin)],
      noindex:req.path === '/tim-kiem' });
  }

  async function showProduct(req, res, preview = false) {
    const item = await model.product(preview ? req.params.id : req.params.slug, preview);
    if (!item) throw notFound();
    const [gallery, related] = await Promise.all([model.gallery(item.id),
      model.products({ categories:[item.category_id], exclude:item.id, limit:4 })]);
    if (item.thumbnail) gallery.unshift({ image_path:item.thumbnail, alt_text:item.name });
    const images = gallery.filter((image,i) => gallery.findIndex(entry => entry.image_path === image.image_path) === i);
    const crumbs = [{ label:'Sản phẩm', path:'/san-pham' },
      { label:item.category_name, path:'/danh-muc/' + item.category_slug },
      { label:item.name, path:'/san-pham/' + item.slug }];
    const structured = [{ '@context':'https://schema.org','@type':'Product',name:item.name,sku:item.sku,
      description:item.short_description || undefined,
      image:images.length ? images.map(x => new URL(assetUrl(x.image_path),config.origin).href) : undefined,
      brand:item.brand_name ? {'@type':'Brand',name:item.brand_name} : undefined,
      offers:item.actual_price == null ? undefined : { '@type':'Offer',price:item.actual_price,priceCurrency:'VND',
        url:new URL('/san-pham/' + item.slug, config.origin).href } }, schemaBreadcrumb(crumbs,config.origin)];
    res.render('pages/product', { title:item.meta_title || item.name, description:item.meta_description || item.short_description,
      ogImage:item.thumbnail, item, images, related:related.items, rich:cleanHtml(item.description), crumbs, structured, noindex:preview });
  }

  async function articles(req, res) {
    const list = await model.postCategories();
    const cat = req.params.category ? list.find(c => c.slug === req.params.category) : null;
    if (req.params.category && !cat) throw notFound();
    const title = cat?.name || 'Cẩm nang ' + res.locals.siteName;
    const page = pageNumber(req.query.page);
    const items = await model.posts({ category:cat?.slug, limit:pageSize+1, offset:(page-1)*pageSize });
    res.render('pages/articles', { title, items:items.slice(0,pageSize), list, cat, page, hasNext:items.length>pageSize });
  }

  async function showPost(req, res, preview = false) {
    const item = await model.post(preview ? req.params.id : req.params.slug, preview);
    if (!item) throw notFound();
    const related = await model.posts({ category:item.category_slug, exclude:item.id, limit:3 });
    const crumbs = [{label:'Bài viết',path:'/bai-viet'},
      {label:item.category_name,path:'/danh-muc-bai-viet/' + item.category_slug},
      {label:item.title,path:'/bai-viet/' + item.slug}];
    const structured = [{ '@context':'https://schema.org','@type':'Article',headline:item.title,
      datePublished:item.published_at ? sqlDate(item.published_at).toISOString() : undefined,
      image:item.thumbnail ? new URL(assetUrl(item.thumbnail),config.origin).href : undefined,
      author:item.author_name ? {'@type':'Person', name:item.author_name} : undefined },
      schemaBreadcrumb(crumbs,config.origin)];
    res.render('pages/article', { title:item.meta_title || item.title, ogImage:item.thumbnail, item, related,
      description:item.meta_description || item.excerpt, rich:cleanHtml(item.content), crumbs, structured, noindex:preview });
  }

  function contact(req, res, data = {}) {
    const { site, siteName } = res.locals;
    const formFields = data.formFields ?? visibleContactFields(site[contactFormKey]);
    res.render('pages/contact', { title:stringValue(site.contact_page_title) || 'Liên hệ ' + siteName,
      titleStyle:contactHeadingStyle(site.contact_page_size,site.contact_page_color),
      introTitle:stringValue(site.contact_intro_title) || 'Tư vấn quà tặng',
      introStyle:contactHeadingStyle(site.contact_intro_size,site.contact_intro_color),
      csrf:formToken(req), sent:req.query.sent === '1',
      values:{ message:stringValue(req.query.san_pham).slice(0,174) ? 'Tôi muốn nhận tư vấn về ' + stringValue(req.query.san_pham).slice(0,174) + '.' : '' },
      errors:{}, ...data, formFields });
  }

  async function submitContact(req, res) {
    if (stringValue(req.body.website)) return res.redirect(303, '/lien-he?sent=1');
    const formFields = visibleContactFields(res.locals.site[contactFormKey]);
    const { values, errors } = validateContact(req.body,formFields);
    if (Object.keys(errors).length) return contact(req,res.status(422),{ formFields, values, errors, sent:false });
    await model.saveContact(values);
    res.redirect(303, '/lien-he?sent=1');
  }

  function pageInfo(req, res) {
    const about = req.path === '/gioi-thieu';
    const route = req.path.slice(1);
    if (!about && !Object.hasOwn(policies,route)) throw notFound();
    const { site, siteName } = res.locals;
    const [key,title] = about ? ['about',site.about_title || 'Giới thiệu ' + siteName] : policies[route];
    let rich = cleanHtml(site[key] || '');
    if (about) {
      // Use the current name in the original demo paragraph and preserve custom copy.
      rich = rich.replace('<p>Givana' + aboutIntro + '</p>',
        () => '<p>' + escapeXml(siteName) + aboutIntro + '</p>');
    }
    res.render('pages/info', { title, rich, picture:about ? site.about_image : '', noindex:!rich });
  }

  async function sitemap(req,res) {
    const [groups, site] = await Promise.all([model.sitemap(),model.settings()]);
    const paths = [...sitemapPages, ...Object.entries(policies).filter(([,item])=>site[item[0]]).map(([route])=>'/' + route)]
      .map(path => ({path}));
    for (const [prefix, items] of groups) {
      paths.push(...items.map(item => ({path:prefix + item.slug,
        lastmod:item.updated_at ? sqlDate(item.updated_at).toISOString().slice(0,10) : undefined})));
    }
    res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      paths.filter(item=>localHref(item.path)).map(({path,lastmod})=>'<url><loc>' +
      escapeXml(new URL(path,config.origin).href) + '</loc>' +
      (lastmod ? '<lastmod>' + escapeXml(lastmod) + '</lastmod>' : '') + '</url>').join('') + '</urlset>');
  }
  return { common, home, catalog, showProduct, articles, showPost, contact, submitContact, pageInfo, sitemap };
}
