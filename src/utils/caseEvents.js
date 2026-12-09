/**
 * Tells the sidebar's open-claims count (Disputes & Claims) to refresh right
 * away after a claim or incident is created or changes status, e.g. "resolved".
 */
export const CLAIMS_CHANGED = 'wakilibot:claims-changed';

export const notifyClaimsChanged = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CLAIMS_CHANGED));
  }
};

export const onClaimsChanged = (handler) => {
  window.addEventListener(CLAIMS_CHANGED, handler);
  return () => window.removeEventListener(CLAIMS_CHANGED, handler);
};
