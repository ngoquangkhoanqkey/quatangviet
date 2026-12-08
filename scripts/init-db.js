import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { readDatabaseConfig, testDatabaseName } from '../src/config/env.js';
import { foldVietnamese } from '../src/utils/text.js';

const args = new Set(process.argv.slice(2));
const seed = args.has('--seed');
const create = args.has('--create');
const images = {
  media: ['path'], categories: ['image'], brands: ['logo'], products: ['thumbnail'],
  product_images: ['image_path'], posts: ['thumbnail'], banners: ['image_desktop','image_mobile'],
  collections: ['image'], videos: ['thumbnail']
};
let connection;
try {
  if (seed && process.env.NODE_ENV === 'production') throw new Error('Dữ liệu demo chỉ được nạp ngoài production.');
  const db = readDatabaseConfig(args.has('--test') ? {...process.env, DB_NAME:testDatabaseName()} : process.env);
  connection = await mysql.createConnection({...db, ...(create ? { database:undefined } : {})});
  if (create) {
    // readDatabaseConfig validates the identifier and rejects system schemas.
    const name = '\x60' + db.database + '\x60';
    await connection.query('CREATE DATABASE IF NOT EXISTS '+name+' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    await connection.query('USE '+name);
  }
  await connection.query("SET time_zone = '+00:00'");
  for (const file of seed ? ['schema.sql', 'seed.sql'] : ['schema.sql']) {
    const sql = await readFile(new URL(`../database/${file}`, import.meta.url), 'utf8');
    // Our SQL files terminate each statement at the end of a line.
    for (const statement of sql.replace(/^\uFEFF/, '').split(/;[ \t]*(?:\r?\n|$)/).map(s=>s.trim()).filter(Boolean)) {
      await connection.query(statement);
    }
    console.log(`Đã chạy ${file} trên ${db.database}.`);
  }
  const [columns] = await connection.query(`SELECT TABLE_NAME AS table_name,COLUMN_NAME AS column_name,
    CHARACTER_MAXIMUM_LENGTH AS max_length,COLUMN_DEFAULT AS default_value
    FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()`);
  const column = (table,name) => columns.find(item=>item.table_name===table && item.column_name===name);
  if (!column('media','public_id')) {
    await connection.query('ALTER TABLE media ADD COLUMN public_id VARCHAR(255) NULL');
  }
  const [indexes] = await connection.query("SHOW INDEX FROM media WHERE Key_name='uq_media_public_id'");
  if (!indexes.length) await connection.query('ALTER TABLE media ADD UNIQUE INDEX uq_media_public_id (public_id)');
  // Old columns retain their data. New uploads store only the URL and public ID.
  for (const [field,fallback] of Object.entries({original_name:"''",width:0,height:0,bytes:0})) {
    if (column('media',field)?.default_value === null) {
      await connection.query(`ALTER TABLE media ALTER COLUMN ${field} SET DEFAULT ${fallback}`);
    }
  }
  for (const [table,fields] of Object.entries(images)) {
    for (const field of fields) {
      const existing = column(table,field);
      if (Number(existing?.max_length) >= 512) continue;
      const fallback = existing?.default_value;
      await connection.query(`ALTER TABLE ${table} MODIFY COLUMN ${field} VARCHAR(512) NOT NULL` +
        (fallback == null ? '' : " DEFAULT ''"));
    }
  }
  if (!column('products','name_search')) {
    await connection.query("ALTER TABLE products ADD COLUMN name_search VARCHAR(190) NOT NULL DEFAULT '' AFTER name");
  }
  for (;;) {
    const [products] = await connection.query("SELECT id,name FROM products WHERE CHAR_LENGTH(name_search)=0 LIMIT 250");
    if (!products.length) break;
    for (const product of products) {
      await connection.execute("UPDATE products SET name_search=? WHERE id=? AND CHAR_LENGTH(name_search)=0",
        [foldVietnamese(product.name) || product.name, product.id]);
    }
  }
} catch (error) {
  console.error('Khởi tạo TiDB thất bại:',error.code || error.message);
  process.exitCode = 1;
} finally {
  await connection?.end();
}
