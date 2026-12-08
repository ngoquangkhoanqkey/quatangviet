import mysql from 'mysql2/promise';

export const connectionLimit = 5;

export function createPool(config) {
  const pool = mysql.createPool({ ...config.db, connectionLimit, maxIdle:2, idleTimeout:30000, queueLimit:25 });
  pool.on('connection', connection => {
    connection.query("SET time_zone = '+00:00'", error => {
      if (error) connection.destroy();
    });
  });
  return pool;
}
