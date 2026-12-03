import { useEffect, useRef, useState } from 'react';
import { getMonitors } from '../components/services/api';

const POLL_MS = 30000;
const SEEN_KEY = 'ctdru_monitor_failing_ids';

export const alertPermission = () => {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return window.Notification.permission;
};

export const requestAlertPermission = async () => {
  if (alertPermission() === 'unsupported') return 'unsupported';
  try {
    return await window.Notification.requestPermission();
  } catch {
    return alertPermission();
  }
};

const readSeen = () => {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(SEEN_KEY) || '[]'));
  } catch {
    return new Set();
  }
};

const writeSeen = (ids) => {
  try {
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...ids]));
  } catch {
    // Storage blocked: we may re-notify after a reload, which is acceptable.
  }
};

const notify = (title, body) => {
  if (alertPermission() !== 'granted') return;
  try {
    // eslint-disable-next-line no-new
    new window.Notification(title, { body, tag: title, requireInteraction: true });
  } catch {
    // Some browsers only allow notifications from a service worker.
  }
};

/**
 * Polls /monitors from every dashboard page (it's mounted by the Sidebar) so
 * an officer working on another screen still finds out when a channel goes
 * down. Returns the current number of failing checks for the nav badge.
 */
export const useMonitorAlerts = () => {
  const [failing, setFailing] = useState(0);
  const seen = useRef(readSeen());

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const snap = await getMonitors();
        if (!alive || !snap || !Array.isArray(snap.monitors)) return;
        const down = snap.monitors.filter((m) => m.status === 'failing');
        setFailing(down.length);

        const nowIds = new Set(down.map((m) => m.id));
        down
          .filter((m) => !seen.current.has(m.id))
          .forEach((m) => notify(`DOWN: ${m.name}`, m.last_result?.detail || `${m.channel} check is failing`));
        [...seen.current]
          .filter((id) => !nowIds.has(id))
          .forEach((id) => {
            const m = snap.monitors.find((x) => x.id === id);
            if (m) notify(`RECOVERED: ${m.name}`, `${m.channel} is answering again`);
          });
        seen.current = nowIds;
        writeSeen(nowIds);
      } catch {
        // Badge keeps its last value; the Monitors page shows the error.
      }
    };
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  return failing;
};
