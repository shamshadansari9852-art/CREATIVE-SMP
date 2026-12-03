import crypto from 'node:crypto';
import { db, cookieMap, setCookie, sha } from '../../_lib.js';

async function discordFetch(url, token) {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`Discord API returned ${r.status}`);
  return r.json();
}
export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).send('Method not allowed'); }
  const cookies = cookieMap(req);
  const state = req.query?.state;
  if (!state || !cookies.csmp_oauth_state || state !== cookies.csmp_oauth_state) return res.status(400).send('Login expired or invalid. Please return to the website and try again.');
  setCookie(res, 'csmp_oauth_state', '', 0, { clear: true });
  if (req.query?.error || !req.query?.code) return res.redirect('/#discord-reward');
  const { DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, DISCORD_REDIRECT_URI, DISCORD_GUILD_ID } = process.env;
  try {
    const body = new URLSearchParams({ client_id: DISCORD_CLIENT_ID, client_secret: DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code: req.query.code, redirect_uri: DISCORD_REDIRECT_URI });
    const tokenResponse = await fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
    if (!tokenResponse.ok) throw new Error('Could not complete Discord login. Check the OAuth redirect URL and credentials.');
    const tokenData = await tokenResponse.json();
    const user = await discordFetch('https://discord.com/api/users/@me', tokenData.access_token);
    let after = '';
    let member = false;
    for (let page = 0; page < 10; page++) {
      const endpoint = new URL('https://discord.com/api/users/@me/guilds');
      endpoint.searchParams.set('limit', '200');
      if (after) endpoint.searchParams.set('after', after);
      const guilds = await discordFetch(endpoint.toString(), tokenData.access_token);
      member = guilds.some(g => g.id === DISCORD_GUILD_ID);
      if (member || guilds.length < 200) break;
      after = guilds[guilds.length - 1].id;
    }
    if (!member) return res.redirect('/?reward_error=not_member#discord-reward');
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const sql = db();
    await sql`INSERT INTO discord_sessions (session_hash, discord_id, discord_username, expires_at) VALUES (${sha(sessionToken)}, ${user.id}, ${user.global_name || user.username}, NOW() + INTERVAL '7 days') ON CONFLICT (session_hash) DO NOTHING`;
    setCookie(res, 'csmp_session', sessionToken, 604800);
    return res.redirect('/?reward_login=success#discord-reward');
  } catch (error) {
    console.error('Discord OAuth callback failed:', error);
    return res.status(500).send('Discord login failed. Please try again or contact server staff.');
  }
}
