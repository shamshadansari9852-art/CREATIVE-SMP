import crypto from 'node:crypto';
import { setCookie } from '../_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).send('Method not allowed'); }
  const { DISCORD_CLIENT_ID, DISCORD_REDIRECT_URI } = process.env;
  if (!DISCORD_CLIENT_ID || !DISCORD_REDIRECT_URI || !process.env.DISCORD_CLIENT_SECRET || !process.env.DISCORD_GUILD_ID) return res.status(500).send('Discord OAuth environment variables are incomplete.');
  const state = crypto.randomBytes(32).toString('hex');
  setCookie(res, 'csmp_oauth_state', state, 600);
  const url = new URL('https://discord.com/oauth2/authorize');
  url.searchParams.set('client_id', DISCORD_CLIENT_ID);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('redirect_uri', DISCORD_REDIRECT_URI);
  url.searchParams.set('scope', 'identify guilds');
  url.searchParams.set('state', state);
  res.writeHead(302, { Location: url.toString(), 'Cache-Control': 'no-store' });
  res.end();
}
