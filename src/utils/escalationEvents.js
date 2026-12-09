/**
 * Tells the sidebar's "Open Escalations" count to refresh right away after an
 * escalation's status changes (e.g. "Mark resolved"), instead of waiting for
 * the next page change or poll.
 */
export const ESCALATIONS_CHANGED = 'wakilibot:escalations-changed';

export const notifyEscalationsChanged = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(ESCALATIONS_CHANGED));
  }
};

export const onEscalationsChanged = (handler) => {
  window.addEventListener(ESCALATIONS_CHANGED, handler);
  return () => window.removeEventListener(ESCALATIONS_CHANGED, handler);
};
