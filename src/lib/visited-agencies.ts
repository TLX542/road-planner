import { Redis } from "@upstash/redis";

const VISITED_SET_KEY = "agencies:visited";
// Free-text notes per agency, e.g. "gate code changed" or "ask for Marc at
// reception". Stored as a single Redis hash (field = agency id, value =
// comment text) on the same Redis instance as the visited set above — one
// small piece of shared state doesn't warrant a second store.
const COMMENTS_HASH_KEY = "agencies:comments";
const STATE_HASH_KEY = "agencies:state"; // 0=unvisited, 1=visited, 2=orange (needs return)

// @vercel/kv is deprecated — Vercel KV moved to Upstash Redis under Vercel
// Integrations. `Redis.fromEnv()` reads whichever REST URL/token env vars
// the integration injected (commonly KV_REST_API_URL / KV_REST_API_TOKEN,
// or UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN depending on the
// integration version — check the project's Environment Variables tab in
// the Vercel dashboard after connecting it if this throws).
const redis = Redis.fromEnv();

/**
 * Get the state for all agencies as a map of agencyId => state number.
 * State meanings:
 *   0 = unvisited (default)
 *   1 = visited
 *   2 = orange / needs return
 */
export async function getAgencyStates(): Promise<Map<string, number>> {
  const states = await redis.hgetall<Record<string, string>>(STATE_HASH_KEY);
  const map = new Map<string, number>();
  for (const [id, val] of Object.entries(states ?? {})) {
    map.set(id, parseInt(val, 10));
  }
  return map;
}

/**
 * Set the state for a single agency.
 * @param state 0=unvisited, 1=visited, 2=orange
 */
export async function setAgencyState(agencyId: string, state: number): Promise<void> {
  if (state < 0 || state > 2) {
    throw new Error(`Invalid agency state: ${state}`);
  }
  await redis.hset(STATE_HASH_KEY, { [agencyId]: state.toString() });
}

/**
 * Backward-compatible helper: get agency IDs that are in the visited state (state===1).
 */
export async function getVisitedAgencyIds(): Promise<Set<string>> {
  const states = await getAgencyStates();
  const visited = new Set<string>();
  for (const [id, state] of states) {
    if (state === 1) {
      visited.add(id);
    }
  }
  return visited;
}

/**
 * Backward-compatible helper: set visited boolean (true => state 1, false => state 0).
 * @deprecated Use setAgencyState instead.
 */
export async function setAgencyVisited(agencyId: string, visited: boolean): Promise<void> {
  await setAgencyState(agencyId, visited ? 1 : 0);
}

/**
 * Every agency comment currently saved, keyed by agency id. Same sharing
 * rationale as getVisitedAgencyIds above: a comment left by whoever's
 * driving the route should show up for everyone else loading the site, not
 * just live in that one browser.
 */
export async function getAgencyComments(): Promise<Map<string, string>> {
  const comments = await redis.hgetall<Record<string, string>>(COMMENTS_HASH_KEY);
  return new Map(Object.entries(comments ?? {}));
}

export async function setAgencyComment(agencyId: string, comment: string): Promise<void> {
  const trimmed = comment.trim();

  if (trimmed.length === 0) {
    // Blanking the textarea removes the field entirely instead of leaving
    // an empty-string entry sitting in the hash forever.
    await redis.hdel(COMMENTS_HASH_KEY, agencyId);
  } else {
    await redis.hset(COMMENTS_HASH_KEY, { [agencyId]: trimmed });
  }
}