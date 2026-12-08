import session from 'express-session';

const now = () => Math.floor(Date.now()/1000);

function expires(data) {
  const milliseconds = data.cookie.expires ? new Date(data.cookie.expires).getTime() : Date.now()+28800000;
  return Math.floor(milliseconds/1000);
}

export class MySqlSessionStore extends session.Store {
  constructor(pool) {
    super();
    this.pool = pool;
  }

  get(id, callback) {
    this.pool.execute('SELECT data FROM sessions WHERE session_id=? AND expires>?',[id,now()])
      .then(([rows])=>rows[0] ? JSON.parse(rows[0].data) : null)
      .then(data=>callback(null,data),callback);
  }

  set(id,data,callback) {
    const expiry = expires(data);
    const encoded = JSON.stringify(data);
    this.pool.execute('INSERT INTO sessions (session_id,expires,data) VALUES (?,?,?) ' +
      'ON DUPLICATE KEY UPDATE expires=?,data=?',[id,expiry,encoded,expiry,encoded])
      .then(()=>callback?.(),error=>callback?.(error));
  }

  touch(id,data,callback) {
    this.pool.execute('UPDATE sessions SET expires=? WHERE session_id=? AND expires>?',[expires(data),id,now()])
      .then(()=>callback?.(),error=>callback?.(error));
  }

  destroy(id,callback) {
    this.pool.execute('DELETE FROM sessions WHERE session_id=?',[id])
      .then(()=>callback?.(),error=>callback?.(error));
  }

  prune() {
    return this.pool.execute('DELETE FROM sessions WHERE expires<=?',[now()]);
  }
}
