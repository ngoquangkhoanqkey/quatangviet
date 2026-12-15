import { foldVietnamese } from '../utils/text.js';
import { paginationSql } from '../utils/sql.js';

const activeCategories = `WITH RECURSIVE active_categories AS (
  SELECT id FROM categories WHERE parent_id IS NULL AND status = 'active'
  UNION ALL SELECT c.id FROM categories c JOIN active_categories a ON a.id=c.parent_id WHERE c.status='active'
) `;
const productFrom = ' FROM products p JOIN categories c ON c.id=p.category_id LEFT JOIN brands b ON b.id=p.brand_id';
const productColumns = `SELECT p.*, c.name AS category_name, c.slug AS category_slug, b.name AS brand_name,
  b.slug AS brand_slug, COALESCE(p.sale_price,p.price) AS actual_price`;
const productVisible = "p.status='published' AND c.id IN (SELECT id FROM active_categories) AND (b.id IS NULL OR b.status='active')";
const postFrom = ' FROM posts p JOIN post_categories c ON c.id=p.category_id LEFT JOIN users u ON u.id=p.author_id';
const postColumns = 'SELECT p.*, c.name AS category_name, c.slug AS category_slug, u.name AS author_name';
const postVisible = "p.status='published' AND c.status='active' AND p.published_at <= UTC_TIMESTAMP()";
const orders = {
  standard: 'p.sort_order, p.id DESC', newest: 'p.id DESC',
  priceAsc: 'actual_price IS NULL, actual_price, p.id DESC',
  priceDesc: 'actual_price IS NULL, actual_price DESC, p.id DESC'
};

export function contains(value) {
  return '%' + value.replace(/[!%_]/g, '!$&') + '%';
}

export function storefront(pool) {
  const rows = async (sql, args = []) => (await pool.execute(sql, args))[0];

  async function products({ categories, brand, search, featured, exclude, min, max,
    sort = 'standard', limit = 12, offset = 0, count = false } = {}) {
    const conditions = [productVisible];
    const args = [];
    if (categories?.length) {
      conditions.push(`p.category_id IN (${categories.map(() => '?').join(',')})`);
      args.push(...categories);
    }
    if (brand) { conditions.push('b.slug = ?'); args.push(brand); }
    if (search) {
      conditions.push("(p.name_search LIKE ? ESCAPE '!' OR p.sku LIKE ? ESCAPE '!')");
      args.push(contains(foldVietnamese(search)), contains(search));
    }
    if (featured) conditions.push('p.is_featured=1');
    if (exclude) { conditions.push('p.id<>?'); args.push(exclude); }
    if (min != null) { conditions.push('COALESCE(p.sale_price,p.price)>=?'); args.push(min); }
    if (max != null) { conditions.push('COALESCE(p.sale_price,p.price)<=?'); args.push(max); }
    const where = productFrom + ' WHERE ' + conditions.join(' AND ');
    const order = Object.hasOwn(orders, sort) ? orders[sort] : orders.standard;
    const [items, totals] = await Promise.all([
      rows(activeCategories + productColumns + where + ' ORDER BY ' + order + paginationSql(limit,offset), args),
      count ? rows(activeCategories + 'SELECT COUNT(*) AS total' + where, args) : []
    ]);
    return { items, total: totals[0]?.total ?? items.length };
  }

  async function posts({ category, exclude, limit = 12, offset = 0 } = {}) {
    const conditions = [postVisible];
    const args = [];
    if (category) { conditions.push('c.slug=?'); args.push(category); }
    if (exclude) { conditions.push('p.id<>?'); args.push(exclude); }
    return rows(postColumns + postFrom + ' WHERE ' + conditions.join(' AND ') +
      ' ORDER BY p.published_at DESC, p.id DESC' + paginationSql(limit,offset), args);
  }

  async function product(slug, preview = false) {
    const sql = (preview ? '' : activeCategories) + productColumns + productFrom +
      ' WHERE ' + (preview ? 'p.id=?' : productVisible + ' AND p.slug=?');
    const [item] = await rows(sql, [slug]);
    return item;
  }

  function purchasableProducts(ids) {
    if (!ids.length) return [];
    return rows(activeCategories + 'SELECT p.id,p.name,p.slug,p.sku,p.thumbnail,COALESCE(p.sale_price,p.price) AS actual_price' +
      productFrom + ' WHERE ' + productVisible + ' AND p.price IS NOT NULL AND p.id IN (' +
      ids.map(() => '?').join(',') + ')', ids);
  }

  async function post(slug, preview = false) {
    const [item] = await rows(postColumns + postFrom + ' WHERE ' +
      (preview ? 'p.id=?' : postVisible + ' AND p.slug=?'), [slug]);
    return item;
  }

  async function settings() {
    return Object.fromEntries((await rows('SELECT setting_key,setting_value FROM settings'))
      .map(row => [row.setting_key,row.setting_value]));
  }

  async function home() {
    const [banners, featured, latestPosts, collections, videos] = await Promise.all([
      rows("SELECT * FROM banners WHERE status='active' ORDER BY sort_order,id LIMIT 15"),
      products({ featured: true, limit: 8 }),
      posts({ limit: 3 }),
      rows("SELECT * FROM collections WHERE status='active' ORDER BY sort_order,id LIMIT 6"),
      rows("SELECT * FROM videos WHERE status='active' ORDER BY sort_order,id LIMIT 4")
    ]);
    return { banners, featured: featured.items, posts: latestPosts, collections, videos };
  }

  async function sitemap() {
    const [cats, brands, products, postCats, posts] = await Promise.all([
      rows(activeCategories + 'SELECT c.slug FROM categories c JOIN active_categories a ON a.id=c.id'),
      rows("SELECT slug FROM brands WHERE status='active'"),
      rows(activeCategories + 'SELECT p.slug,p.updated_at,p.thumbnail' + productFrom + ' WHERE ' + productVisible),
      rows("SELECT slug FROM post_categories WHERE status='active'"),
      rows('SELECT p.slug,p.updated_at,p.thumbnail' + postFrom + ' WHERE ' + postVisible)
    ]);
    return [['/danh-muc/', cats], ['/thuong-hieu/', brands], ['/san-pham/', products],
      ['/danh-muc-bai-viet/', postCats], ['/bai-viet/', posts]];
  }

  function saveContact({ company_name = '', full_name = '', phone = '', email = '', message = '' }) {
    return pool.execute('INSERT INTO contacts (company_name,full_name,phone,email,message) VALUES (?,?,?,?,?)',
      [company_name,full_name,phone,email,message]);
  }

  function groupedProducts(categoryIds) {
    if (!categoryIds.length) return [];
    return rows(activeCategories + `SELECT * FROM (
      ${productColumns}, ROW_NUMBER() OVER (PARTITION BY p.category_id ORDER BY p.sort_order,p.id DESC) AS section_order
      ${productFrom} WHERE ${productVisible} AND p.category_id IN (${categoryIds.map(() => '?').join(',')})
    ) list WHERE section_order <= 4 ORDER BY section_order`, categoryIds);
  }

  return {
    products, posts, product, purchasableProducts, post, settings, home, sitemap, saveContact, groupedProducts,
    gallery: id => rows('SELECT image_path,alt_text FROM product_images WHERE product_id=? ORDER BY sort_order,id', [id]),
    categories: () => rows(activeCategories + 'SELECT c.* FROM categories c JOIN active_categories a ON a.id=c.id ORDER BY c.sort_order,c.id'),
    brands: () => rows("SELECT * FROM brands WHERE status='active' ORDER BY sort_order,id"),
    postCategories: () => rows("SELECT * FROM post_categories WHERE status='active' ORDER BY name")
  };
}
