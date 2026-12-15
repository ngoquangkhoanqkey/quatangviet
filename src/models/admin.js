import { notFound } from '../utils/http.js';
import { contains } from './storefront.js';
import { mediaLabel, sqlDate } from '../utils/text.js';
import { paginationSql } from '../utils/sql.js';

function identifier(value) {
  if (!/^[a-z][a-z0-9_]*$/.test(value)) throw new Error('Invalid model identifier');
  return '\x60' + value + '\x60';
}

export function adminModel(pool) {
  const rows = async (sql, args = [], db = pool) => (await db.execute(sql,args))[0];

  async function transaction(work) {
    const db = await pool.getConnection();
    try {
      await db.beginTransaction();
      const result = await work(db);
      await db.commit();
      return result;
    } catch (error) {
      await db.rollback();
      throw error;
    } finally {
      db.release();
    }
  }

  async function list(table, { limit = 20, offset = 0, search = '', status = '', fields = [] } = {}) {
    const tests = [];
    const values = [];
    if (search && fields.length) {
      tests.push('(' + fields.map(field => identifier(field) + " LIKE ? ESCAPE '!'").join(' OR ') + ')');
      values.push(...fields.map(() => contains(search)));
    }
    if (status) { tests.push('status=?'); values.push(status); }
    const where = tests.length ? ' WHERE ' + tests.join(' AND ') : '';
    const suffix = ' FROM ' + identifier(table) + where;
    const columns = table === 'users' ? 'id,name,email,role,status,created_at' : '*';
    const [items, totals] = await Promise.all([
      rows('SELECT ' + columns + suffix + ' ORDER BY id DESC' + paginationSql(limit,offset), values),
      rows('SELECT COUNT(*) AS total' + suffix, values)
    ]);
    return { items, total:totals[0].total };
  }

  async function get(table,id,db=pool) {
    const [row] = await rows('SELECT * FROM ' + identifier(table) + ' WHERE id=?', [id], db);
    if (!row) throw notFound();
    return row;
  }

  async function add(table,data,db=pool) {
    const fields = Object.keys(data).map(identifier);
    const [result] = await db.execute(
      `INSERT INTO ${identifier(table)} (${fields.join(',')}) VALUES (${fields.map(() => '?').join(',')})`,
      Object.values(data));
    return result.insertId;
  }

  async function update(table,id,data,db=pool) {
    const fields = Object.keys(data).map(field=>identifier(field)+'=?');
    const [result] = await db.execute('UPDATE ' + identifier(table) + ' SET ' + fields.join(',') + ' WHERE id=?',
      [...Object.values(data),id]);
    if (!result.affectedRows) await get(table,id,db);
  }

  async function remove(table,id) {
    const [result] = await pool.execute('DELETE FROM ' + identifier(table) + ' WHERE id=?',[id]);
    if (!result.affectedRows) throw notFound();
  }

  async function dashboard() {
    const [[count], products, posts] = await Promise.all([
      rows(`SELECT (SELECT COUNT(*) FROM products) products,
        (SELECT COUNT(*) FROM products WHERE status='published') published,
        (SELECT COUNT(*) FROM products WHERE status='draft') draft,
        (SELECT COUNT(*) FROM categories) categories,
        (SELECT COUNT(*) FROM posts) posts,
        (SELECT COUNT(*) FROM contacts WHERE status='new') contacts`),
      rows('SELECT id,name AS title,status,updated_at FROM products ORDER BY updated_at DESC,id DESC LIMIT 5'),
      rows('SELECT id,title,status,updated_at FROM posts ORDER BY updated_at DESC,id DESC LIMIT 5')
    ]);
    return { count, latest:[...products.map(p=>({...p, resource:'products'})), ...posts.map(p=>({...p, resource:'posts'}))]
      .sort((a,b)=>sqlDate(b.updated_at)-sqlDate(a.updated_at)).slice(0,8) };
  }

  async function lookup(names) {
    const lookups = await Promise.all([...new Set(names)].map(async name => {
      const data = name === 'media'
        ? (await rows('SELECT path,public_id FROM media ORDER BY id DESC'))
          .map(asset=>({value:asset.path,label:mediaLabel(asset)}))
        : await rows('SELECT id AS value,name AS label FROM '+identifier(name)+' ORDER BY name');
      return [name,data];
    }));
    return Object.fromEntries(lookups);
  }

  async function guardParent(id, parent, db) {
    const all = await rows('SELECT id,parent_id FROM categories ORDER BY id FOR UPDATE',[],db);
    const parents = new Map(all.map(row=>[row.id,row.parent_id]));
    for (let current = parent, seen = new Set(); current != null; current = parents.get(current)) {
      if (!parents.has(current) || current === id || seen.has(current)) return false;
      seen.add(current);
    }
    return true;
  }

  async function guardAdmin(existing,data,db) {
    const current = await rows("SELECT id FROM users WHERE role='admin' AND status='active' ORDER BY id FOR UPDATE",[],db);
    return !existing || !current.some(row=>row.id===existing.id) || current.length>1 ||
      (data.role==='admin' && data.status==='active');
  }

  async function setGallery(id, gallery, db) {
    await db.execute('DELETE FROM product_images WHERE product_id=?',[id]);
    for (const image of gallery) await add('product_images',{product_id:id,...image},db);
  }

  async function settingValues() {
    return Object.fromEntries((await rows('SELECT setting_key,setting_value FROM settings'))
      .map(row=>[row.setting_key,row.setting_value]));
  }

  async function saveSettings(data) {
    await transaction(async db => {
      for (const [key,value] of Object.entries(data)) {
        const stored = String(value ?? '');
        await db.execute('INSERT INTO settings (setting_key,setting_value) VALUES (?,?) ' +
          'ON DUPLICATE KEY UPDATE setting_value=?', [key,stored,stored]);
      }
    });
  }

  return {
    rows, list, get, add, update, remove, dashboard, lookup, transaction, guardParent, guardAdmin,
    setGallery, settingValues, saveSettings,
    gallery:id=>rows('SELECT image_path,alt_text,sort_order FROM product_images WHERE product_id=? ORDER BY sort_order,id',[id]),
    userByEmail: async email => (await rows('SELECT * FROM users WHERE email=?',[email]))[0],
    userById: async id => (await rows("SELECT * FROM users WHERE id=? AND status='active'",[id]))[0]
  };
}
