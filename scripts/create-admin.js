import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { readConfig } from '../src/config/env.js';
import { createPool } from '../src/config/db.js';
import { hashPassword } from '../src/services/password.js';
import { isEmail } from '../src/validators/contact.js';

const config = readConfig();
let email = process.env.ADMIN_EMAIL?.trim();
let password = process.env.ADMIN_PASSWORD;
if (!email || !password) {
  if (!process.stdin.isTTY) throw new Error('Dùng terminal tương tác hoặc biến ADMIN_EMAIL và ADMIN_PASSWORD.');
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding);
      done();
    }
  });
  const input = createInterface({ input: process.stdin, output, terminal: true });
  try {
    email ||= (await input.question('Email quản trị: ')).trim();
    if (!password) {
      process.stdout.write('Mật khẩu quản trị: ');
      muted = true;
      password = await input.question('');
      process.stdout.write('\n');
    }
  } finally {
    input.close();
  }
}
if (!isEmail(email)) throw new Error('Email không hợp lệ.');
const hash = await hashPassword(password);
const pool = createPool(config);
try {
  await pool.execute("INSERT INTO users (name,email,password_hash,role,status) VALUES (?,?,?,'admin','active')",
    [process.env.ADMIN_NAME?.trim() || 'Quản trị Givana', email.toLowerCase(), hash]);
  console.log('Đã tạo tài khoản quản trị.');
} finally {
  await pool.end();
}
