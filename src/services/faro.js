/**
 * Browser telemetry to Grafana (Faro): page loads and web vitals, JS errors,
 * console errors, and a span for every fetch/XHR. Requests to our own API and
 * agent carry the W3C `traceparent` header, so in Grafana Tempo one trace
 * runs from the click through the backend/agent (and on to OpenAI).
 *
 * Off unless REACT_APP_FARO_URL is set (on the VPS: <site>/faro/collect,
 * forwarded by Caddy to Alloy). Loaded lazily so tests never import it.
 */

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Origins of the given URLs, as regexes for propagateTraceHeaderCorsUrls. */
export const traceHeaderOrigins = (urls) =>
  urls
    .filter(Boolean)
    .map((url) => {
      try {
        return new RegExp(`^${escapeRegex(new URL(url).origin)}(/|$)`);
      } catch (e) {
        return null;
      }
    })
    .filter(Boolean);

export const initFaro = ({ appName, version = '1.0.0', traceUrls = [] } = {}) => {
  const url = process.env.REACT_APP_FARO_URL;
  if (!url || typeof window === 'undefined') return null;
  try {
    // eslint-disable-next-line global-require
    const { initializeFaro, getWebInstrumentations } = require('@grafana/faro-web-sdk');
    // eslint-disable-next-line global-require
    const { TracingInstrumentation } = require('@grafana/faro-web-tracing');
    return initializeFaro({
      url,
      app: { name: appName, version, environment: process.env.NODE_ENV },
      instrumentations: [
        ...getWebInstrumentations({ captureConsole: true }),
        new TracingInstrumentation({
          instrumentationOptions: {
            propagateTraceHeaderCorsUrls: traceHeaderOrigins(traceUrls),
          },
        }),
      ],
    });
  } catch (error) {
    // Telemetry must never break the app.
    // eslint-disable-next-line no-console
    console.warn('[faro] disabled:', error && error.message);
    return null;
  }
};
