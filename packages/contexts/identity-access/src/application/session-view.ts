import type { SessionViewV1 } from '../contracts/index.js';

export function readSessionView(session: SessionViewV1): SessionViewV1 | null {
  const { accountId, sessionRef, emailVerified } = session;
  if (emailVerified !== true || accountId.trim().length === 0 || sessionRef.trim().length === 0) {
    return null;
  }
  return { accountId, sessionRef, emailVerified: true };
}
