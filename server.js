import { createApp } from './src/app.js';
import { readConfig } from './src/config/env.js';
import { createPool } from './src/config/db.js';

const config=readConfig();
const pool=createPool(config);
const app=createApp(config,pool);
try {
  await pool.query('SELECT 1 FROM settings LIMIT 1');
  await app.locals.sessionStore.prune();
} catch (error) {
  console.error('Không khởi động được. Kiểm tra TiDB bằng npm run db:test.',error.code||error.message);
  await pool.end();
  process.exitCode=1;
}
if (!process.exitCode) {
  const server=app.listen(config.port,config.host);
  server.once('listening',()=>{
    console.log(`Givana đang chạy tại http://${config.host}:${server.address().port}`);
  });
  const prune=setInterval(()=>app.locals.sessionStore.prune().catch(error=>console.error('Session cleanup',error.code)),21600000);
  prune.unref();
  server.once('error',async error=>{
    clearInterval(prune);
    console.error('Không mở được cổng ứng dụng.',error.code);
    await pool.end();
    process.exitCode=1;
  });
  const shutdown=()=>server.close(async ()=>{
    clearInterval(prune);
    await pool.end();
  });
  process.once('SIGINT',shutdown);
  process.once('SIGTERM',shutdown);
}
