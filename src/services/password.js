import bcrypt from 'bcrypt';

export function validPassword(value) {
  return typeof value === 'string' && value.length >= 12 && Buffer.byteLength(value) <= 72;
}

export async function hashPassword(password) {
  if (!validPassword(password)) throw new Error('Mật khẩu cần tối thiểu 12 ký tự, tối đa 72 byte UTF-8.');
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, hash) {
  if (typeof password !== 'string' || Buffer.byteLength(password) > 72) return false;
  const dummyHash = '$2b$12$RT9oPKITudJZY7BrndRQdetO38HBY5ZOEYKTEwcR6k2AzJ6b7yPji';
  const matches = await bcrypt.compare(password, hash || dummyHash);
  return Boolean(hash && matches);
}
