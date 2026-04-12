/**
 * Belief layer — thin wrapper around the `beliefs` SDK from thinkn.ai/dev.
 *
 * We scope one Beliefs instance per deliberation session (via `namespace`),
 * so each idea being debated has its own isolated world of beliefs / goals /
 * gaps. The UI calls `before()` to grab context to inject into the next turn
 * and `after()` to fold new assistant observations into the world state.
 *
 * The SDK hits a remote service and requires a `BELIEFS_KEY`. If no key is
 * configured (common in local dev), every method becomes a graceful no-op
 * so the rest of Friction still works.
 */
import Beliefs, {
  BeliefsError,
  BetaAccessError,
  type BeliefContext,
  type BeliefDelta,
  type WorldState,
} from 'beliefs';

const apiKey =
  (import.meta.env.VITE_BELIEFS_KEY as string | undefined) ?? '';
const agent =
  (import.meta.env.VITE_BELIEFS_AGENT as string | undefined) ??
  'friction-deliberation';

// One client per (apiKey, namespace). A namespace is a deliberation session
// id, so cross-session beliefs never leak.
const clients = new Map<string, Beliefs>();

function clientFor(sessionId: string): Beliefs | null {
  if (!apiKey) return null;
  const cached = clients.get(sessionId);
  if (cached) return cached;
  const client = new Beliefs({
    apiKey,
    agent,
    namespace: sessionId,
    thread: sessionId,
  });
  clients.set(sessionId, client);
  return client;
}

function logFailure(label: string, err: unknown) {
  if (err instanceof BetaAccessError) {
    console.warn(
      `[beliefs] ${label}: beta access required — join https://thinkn.ai/waitlist`,
    );
    return;
  }
  if (err instanceof BeliefsError) {
    console.warn(`[beliefs] ${label}: ${err.code} — ${err.message}`);
    return;
  }
  console.warn(`[beliefs] ${label} failed`, err);
}

export const beliefsLayer = {
  /** True when a BELIEFS_KEY is configured and the layer is live. */
  enabled: Boolean(apiKey),

  /** Load context + clarity + suggested moves before the next agent turn. */
  async before(
    sessionId: string,
    input?: string,
  ): Promise<BeliefContext | null> {
    const client = clientFor(sessionId);
    if (!client) return null;
    try {
      return await client.before(input);
    } catch (err) {
      logFailure('before', err);
      return null;
    }
  },

  /** Fold a new observation (usually an assistant message) into the world. */
  async after(
    sessionId: string,
    text: string,
    source?: string,
  ): Promise<BeliefDelta | null> {
    const client = clientFor(sessionId);
    if (!client) return null;
    try {
      return await client.after(text, source ? { source } : undefined);
    } catch (err) {
      logFailure('after', err);
      return null;
    }
  },

  /** Read the full fused world state (for rendering the belief panel). */
  async read(sessionId: string): Promise<WorldState | null> {
    const client = clientFor(sessionId);
    if (!client) return null;
    try {
      return await client.read();
    } catch (err) {
      logFailure('read', err);
      return null;
    }
  },

  /** Drop the cached client (e.g. when the user deletes a session). */
  forget(sessionId: string) {
    clients.delete(sessionId);
  },
};

export type { BeliefContext, BeliefDelta, WorldState } from 'beliefs';
