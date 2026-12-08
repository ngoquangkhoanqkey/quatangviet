import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, open, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import mysql from 'mysql2/promise';
import { readDatabaseConfig, readConfig } from '../src/config/env.js';

const imageName=/^[a-f0-9]{32}\.webp$/;
const artifact=/^(?:database\.sql|uploads\/[a-f0-9]{32}\.webp)$/;

async function sha256(file) {
  const hash=createHash('sha256');
  for await (const data of createReadStream(file)) hash.update(data);
  return hash.digest('hex');
}

async function dump(target,config) {
  const db=await mysql.createConnection({...config.db,dateStrings:true});
  try {
    await db.query("SET time_zone = '+00:00'");
    await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await db.query('START TRANSACTION WITH CONSISTENT SNAPSHOT');
    const [tables]=await db.query(`SELECT TABLE_NAME AS name FROM information_schema.TABLES
      WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE' AND TABLE_NAME<>'sessions'
      ORDER BY TABLE_NAME`);
    const file=await open(target,'wx',0o600);
    try {
      await file.writeFile("SET NAMES utf8mb4;\nSET SESSION sql_mode='STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION';\n"+
        "SET time_zone='+00:00';\nSET FOREIGN_KEY_CHECKS=0;\n");
      for (const {name} of tables) {
        const table=mysql.escapeId(name);
        const [[definition]]=await db.query('SHOW CREATE TABLE '+table);
        await file.writeFile(definition['Create Table']+';\n');
      }
      for (const {name} of tables) {
        const table=mysql.escapeId(name);
        let lastId=0;
        for (;;) {
          const [rows]=await db.execute('SELECT * FROM '+table+' WHERE id>? ORDER BY id LIMIT 100',[lastId]);
          if (!rows.length) break;
          const fields=Object.keys(rows[0]);
          const columns=fields.map(field=>mysql.escapeId(field)).join(',');
          for (const row of rows) {
            const values=fields.map(field=>mysql.escape(row[field])).join(',');
            await file.writeFile(`INSERT INTO ${table} (${columns}) VALUES (${values});\n`);
          }
          lastId=rows.at(-1).id;
        }
      }
      await file.writeFile('SET FOREIGN_KEY_CHECKS=1;\n');
    } finally {
      await file.close();
    }
  } finally {
    // Closing the connection ends the read-only snapshot.
    await db.end();
  }
}

export async function verify(directory) {
  const manifest=JSON.parse(await readFile(join(directory,'manifest.json'),'utf8'));
  const files=Object.entries(manifest.files||{});
  if (!Object.hasOwn(manifest.files||{},'database.sql') || !files.length) throw new Error('Manifest không hợp lệ.');
  for (const [file,hash] of files) {
    if (!artifact.test(file)||!/^[a-f0-9]{64}$/.test(hash)||await sha256(join(directory,file))!==hash) {
      throw new Error('Checksum sai hoặc thiếu file '+file);
    }
  }
  console.log('Đã kiểm tra SHA-256 của '+files.length+' file.');
}

async function backup() {
  const config=readConfig();
  const time=new Date().toISOString().replace(/[^\d]/g,'');
  const parent=resolve(process.env.BACKUP_DIR||'backups');
  const target=join(parent,'givana-'+time);
  await mkdir(parent,{recursive:true});
  await mkdir(target,{mode:0o700});
  await mkdir(join(target,'uploads'),{mode:0o700});
  await dump(join(target,'database.sql'),config);
  const entries=await readdir(config.legacyUploadDir,{withFileTypes:true}).catch(error=>{
    if(error.code==='ENOENT') return [];
    throw error;
  });
  const files=['database.sql'];
  for(const entry of entries) {
    if(!imageName.test(entry.name)) continue;
    if(!entry.isFile()) throw new Error('Chỉ sao lưu file ảnh thông thường.');
    const dest=join('uploads',entry.name);
    await copyFile(join(config.legacyUploadDir,entry.name),join(target,dest));
    files.push('uploads/'+entry.name);
  }
  const hashes={};
  for(const file of files) hashes[file]=await sha256(join(target,file));
  await writeFile(join(target,'manifest.json'),JSON.stringify({
    createdAt:new Date().toISOString(),database:config.db.database,files:hashes
  },null,2)+'\n',{flag:'wx',mode:0o600});
  await verify(target);
  console.log('Backup đã tạo tại '+target);
}

async function restore(directory) {
  await verify(directory);
  const config=readDatabaseConfig();
  if (!config.database.endsWith('_restore_test')) {
    throw new Error('Đặt DB_NAME tới một schema rỗng có hậu tố _restore_test.');
  }
  const sql=await readFile(join(directory,'database.sql'),'utf8');
  const db=await mysql.createConnection(config);
  try {
    const [[{total}]]=await db.query('SELECT COUNT(*) AS total FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()');
    if (Number(total)>0) throw new Error('Schema khôi phục phải rỗng.');
    for (const part of sql.split(/;[ \t]*(?:\r?\n|$)/).map(s=>s.trim()).filter(Boolean)) {
      await db.query(part);
    }
    console.log('Đã khôi phục dữ liệu vào',config.database);
  } finally {
    await db.end();
  }
}

try {
  const [, ,mode,directory]=process.argv;
  if (mode==='--verify'||mode==='--restore') {
    if (!directory) throw new Error('Chỉ định thư mục backup.');
    await (mode==='--verify'?verify:restore)(resolve(directory));
  } else {
    await backup();
  }
} catch (error) {
  console.error('Backup/restore thất bại:',error.code || error.message);
  process.exitCode=1;
}
