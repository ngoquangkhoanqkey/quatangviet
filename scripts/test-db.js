import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { promisify } from 'node:util';
import { readDatabaseConfig, testDatabaseName } from '../src/config/env.js';
import { connectionLimit, createPool } from '../src/config/db.js';
import { MySqlSessionStore } from '../src/services/session-store.js';

const args = new Set(process.argv.slice(2));
let pool;
try {
  const test = args.has('--test');
  if (args.has('--session') && (!test || args.has('--bootstrap'))) {
    throw new Error('--session yêu cầu --test và database kiểm thử đã khởi tạo.');
  }
  const db = readDatabaseConfig(test ? { ...process.env, DB_NAME:testDatabaseName() } : process.env);
  if (args.has('--bootstrap')) delete db.database;
  pool = createPool({ db });
  const connection = await pool.getConnection();
  try {
    const socket = connection.connection.stream;
    assert.ok(socket.encrypted && socket.authorized, 'Kết nối chưa xác thực chứng chỉ TLS.');
    const [[server]] = await connection.query('SELECT VERSION() AS version, DATABASE() AS name, @@session.time_zone AS timezone');
    assert.match(server.version, /tidb/i, 'Máy chủ không tự nhận diện là TiDB.');
    assert.equal(server.timezone,'+00:00');
    console.log(`TiDB ${server.version} | ${socket.getProtocol()} đã xác thực | ${server.name || 'chưa chọn schema'} | pool ≤ ${connectionLimit}`);
  } finally {
    connection.release();
  }
  if (args.has('--session')) {
    const store = new MySqlSessionStore(pool);
    const call = name => promisify(store[name].bind(store));
    const key = 'givana-test-' + randomBytes(16).toString('hex');
    try {
      const fixture = { cookie:{ expires:new Date(Date.now()+60000) }, nonce:'TiDB session check' };
      await call('set')(key,fixture);
      const secondStore = new MySqlSessionStore(pool);
      assert.equal((await promisify(secondStore.get.bind(secondStore))(key)).nonce,fixture.nonce);
      await call('touch')(key,{cookie:{expires:new Date(Date.now()+120000)}});
      const [[row]] = await pool.execute('SELECT expires FROM sessions WHERE session_id=?',[key]);
      assert.ok(row.expires>Math.floor(Date.now()/1000)+60);
      await call('destroy')(key);
      assert.equal(await call('get')(key),null);
      console.log('Session TiDB đạt: lưu, đọc qua store khác, gia hạn và xóa.');
    } finally {
      await call('destroy')(key);
    }
  }
} catch (error) {
  console.error('Kiểm tra TiDB thất bại:',error.code || error.message);
  process.exitCode = 1;
} finally {
  await pool?.end();
}
