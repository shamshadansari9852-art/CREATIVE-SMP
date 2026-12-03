import { getSession, json, requireMethod } from '../_lib.js';
export default async function handler(req, res) {
  if (!requireMethod(req, res, 'GET')) return;
  try {
    const session = await getSession(req);
    if (!session) return json(res, 200, { loggedIn: false });
    return json(res, 200, { loggedIn: true, discordId: session.discord_id, discordUsername: session.discord_username });
  } catch (error) {
    console.error('Reward status failed:', error);
    return json(res, 500, { error: 'Could not check login status.' });
  }
}
