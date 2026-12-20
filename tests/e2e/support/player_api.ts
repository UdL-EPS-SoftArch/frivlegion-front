import type { Page } from 'playwright';

/** Read-only checks against the API for the player logged in in the browser. */
export const API = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080';

/** The session token the front stored at login. */
export async function apiToken(page: Page): Promise<string> {
  const token = await page.evaluate(() => localStorage.getItem('frivlegion_token'));
  if (!token) throw new Error('No session token in the browser');
  return token;
}

/** The logged-in player's saved state for a game (null when none). */
export async function savedPayload(token: string, gameId: string): Promise<string | null> {
  const res = await fetch(`${API}/gameStates/search/findMine?gameId=${encodeURIComponent(gameId)}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/hal+json' },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`findMine answered ${res.status}`);
  return (await res.json()).payload ?? null;
}

/** The numeric id of the logged-in player, from /identity. */
export async function myPlayerId(token: string): Promise<number> {
  const res = await fetch(`${API}/identity`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/hal+json' },
  });
  if (!res.ok) throw new Error(`GET /identity answered ${res.status}`);
  return (await res.json()).id;
}

/** The player's best score on a game (null when the player has none). */
export async function bestScore(playerId: number, gameId: string): Promise<number | null> {
  const res = await fetch(
    `${API}/scores/search/findFirstByPlayerIdAndGameIdOrderByScoreValueDesc?playerId=${playerId}&gameId=${encodeURIComponent(gameId)}`,
    { headers: { Accept: 'application/hal+json' } }
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`best score answered ${res.status}`);
  return (await res.json()).scoreValue ?? null;
}
