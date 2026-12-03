import { db, getSession, json, requireMethod } from '../_lib.js';
export default async function handler(req, res) {
  if (!requireMethod(req, res, 'POST')) return;
  try {
    const session = await getSession(req);
    if (!session) return json(res, 401, { error: 'Please sign in with Discord first.' });
    const { username, edition } = req.body || {};
    const clean = typeof username === 'string' ? username.trim() : '';
    if (!/^[A-Za-z0-9_]{3,16}$/.test(clean)) return json(res, 400, { error: 'Enter a valid Minecraft username (3–16 letters, numbers or underscores).' });
    if (!['Java', 'Bedrock'].includes(edition)) return json(res, 400, { error: 'Choose Java or Bedrock edition.' });
    const sql = db();
    const inserted = await sql`INSERT INTO reward_claims (discord_id, minecraft_username, minecraft_username_lower, edition, status) VALUES (${session.discord_id}, ${clean}, ${clean.toLowerCase()}, ${edition}, 'pending') ON CONFLICT DO NOTHING RETURNING id`;
    if (!inserted.length) {
      const existing = await sql`SELECT status FROM reward_claims WHERE discord_id = ${session.discord_id} OR minecraft_username_lower = ${clean.toLowerCase()} LIMIT 1`;
      return json(res, 409, { error: existing[0]?.status === 'paid' ? 'This Discord or Minecraft account has already claimed the reward.' : 'A claim already exists for this Discord or Minecraft account.' });
    }
    return json(res, 202, { success: true, status: 'pending', message: 'Your claim has been saved. The reward is not paid yet; server payment integration is still being installed.' });
  } catch (error) {
    console.error('Reward claim failed:', error);
    return json(res, 500, { error: 'Could not save your claim. Please try again later.' });
  }
}
