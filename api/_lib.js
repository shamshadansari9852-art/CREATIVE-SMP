import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';

export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured');
  return neon(process.env.DATABASE_URL);
}
export function cookieMap(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map(v => v.trim()).filter(Boolean).map(v => {
    const i = v.indexOf('='); return [decodeURIComponent(v.slice(0, i)), decodeURIComponent(v.slice(i + 1))];
  }));
}
export function setCookie(res, name, value, maxAge, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax', `Max-Age=${maxAge}`];
  if (options.clear) parts.push('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  const existing = res.getHeader('Set-Cookie');
  const cookies = existing ? (Array.isArray(existing) ? existing : [existing]) : [];
  cookies.push(parts.join('; '));
  res.setHeader('Set-Cookie', cookies);
}
export function sha(value) { return crypto.createHash('sha256').update(value).digest('hex'); }
export function json(res, status, data) { res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8').send(JSON.stringify(data)); }
export function requireMethod(req, res, method) {
  if (req.method !== method) { res.setHeader('Allow', method); json(res, 405, { error: 'Method not allowed' }); return false; }
  return true;
}
export async function getSession(req) {
  const token = cookieMap(req).csmp_session;
  if (!token || token.length < 40) return null;
  const sql = db();
  const rows = await sql`SELECT discord_id, discord_username, expires_at FROM discord_sessions WHERE session_hash = ${sha(token)} AND expires_at > NOW() LIMIT 1`;
  return rows[0] || null;
}
