import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Grid,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import {
  NotificationsActive as BellIcon,
  PlayArrow as RunIcon,
  Radar as RadarIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import Sidebar from '../Layout/Sidebar';
import StatCard from './StatCard';
import { tokens } from '../../theme/tokens';
import {
  getMonitorIncidents,
  getMonitors,
  runMonitorNow,
  sendMonitorTestAlert,
} from '../services/api';
import { requestAlertPermission, alertPermission } from '../../utils/monitorAlerts';

const STATUS_META = {
  ok: { label: 'Operational', color: tokens.success },
  degraded: { label: 'Slow', color: tokens.gold },
  failing: { label: 'Down', color: tokens.danger },
  unknown: { label: 'Checking', color: tokens.muted },
  skipped: { label: 'Not configured', color: tokens.muted },
};

const CHANNEL_ORDER = ['Web chat', 'USSD', 'SMS', 'Voice / IVR', 'Languages', 'Frontends', 'Platform'];

const fmtMs = (v) => (v == null ? '—' : `${Math.round(v).toLocaleString()} ms`);
const fmtAgo = (ts) => {
  if (!ts) return 'never';
  const s = Math.max(0, Math.round(Date.now() / 1000 - ts));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
};
const fmtDateTime = (ts) => (ts ? new Date(ts * 1000).toLocaleString() : '—');

const StatusChip = ({ status }) => {
  const meta = STATUS_META[status] || STATUS_META.unknown;
  return (
    <Chip
      size="small"
      label={meta.label}
      sx={{
        fontWeight: 700,
        color: tokens.white,
        bgcolor: meta.color,
        borderRadius: 1,
      }}
    />
  );
};

/** Tiny bar strip of the last checks: height = latency, colour = pass/fail. */
const CheckStrip = ({ history, sloMs }) => {
  const items = (history || []).slice(-40);
  if (!items.length) {
    return <Typography variant="caption" color="text.secondary">No checks yet</Typography>;
  }
  const max = Math.max(sloMs * 1.5, ...items.map((h) => h.latency_ms || 0));
  return (
    <Box
      role="img"
      aria-label={`Last ${items.length} checks, ${items.filter((h) => !h.ok).length} failed`}
      sx={{ display: 'flex', alignItems: 'flex-end', gap: '2px', height: 28 }}
    >
      {items.map((h) => (
        <Tooltip
          key={h.ts}
          title={`${new Date(h.ts * 1000).toLocaleTimeString()} · ${h.ok ? 'ok' : 'failed'} · ${fmtMs(h.latency_ms)}${h.detail ? ` · ${h.detail}` : ''}`}
        >
          <Box
            sx={{
              width: 5,
              height: `${Math.max(12, Math.min(100, ((h.latency_ms || 0) / max) * 100))}%`,
              borderRadius: '1px',
              bgcolor: !h.ok ? tokens.danger : h.latency_ms > sloMs ? tokens.gold : tokens.success,
            }}
          />
        </Tooltip>
      ))}
    </Box>
  );
};

const MonitorRow = ({ monitor, onRun, running }) => {
  const last = monitor.last_result;
  return (
    <TableRow hover>
      <TableCell sx={{ minWidth: 220 }}>
        <Typography fontWeight={700} fontSize="0.9rem">{monitor.name}</Typography>
        <Typography variant="caption" color="text.secondary">{monitor.description}</Typography>
      </TableCell>
      <TableCell><StatusChip status={monitor.status} /></TableCell>
      <TableCell sx={{ minWidth: 220 }}>
        {monitor.status === 'skipped' ? (
          <Typography variant="caption" color="text.secondary">{monitor.skip_reason}</Typography>
        ) : (
          <CheckStrip history={monitor.history} sloMs={monitor.slo_ms} />
        )}
      </TableCell>
      <TableCell align="right">
        <Typography fontSize="0.85rem" sx={{ color: last && last.latency_ms > monitor.slo_ms ? tokens.gold : 'inherit' }}>
          {fmtMs(last?.latency_ms)}
        </Typography>
        <Typography variant="caption" color="text.secondary">target {fmtMs(monitor.slo_ms)}</Typography>
      </TableCell>
      <TableCell align="right">{fmtMs(monitor.p95_ms_24h)}</TableCell>
      <TableCell align="right">
        {monitor.uptime_24h == null ? '—' : `${monitor.uptime_24h.toFixed(monitor.uptime_24h === 100 ? 0 : 2)}%`}
      </TableCell>
      <TableCell sx={{ maxWidth: 260 }}>
        <Typography variant="caption" sx={{ color: last && !last.ok ? tokens.danger : 'text.secondary' }}>
          {last ? last.detail || (last.ok ? 'ok' : 'failed') : '—'}
        </Typography>
        <Typography variant="caption" display="block" color="text.secondary">{fmtAgo(monitor.last_run)}</Typography>
      </TableCell>
      <TableCell align="right">
        <Tooltip title="Run this check now">
          <span>
            <Button
              size="small"
              onClick={() => onRun(monitor.id)}
              disabled={running || monitor.status === 'skipped'}
              startIcon={running ? <CircularProgress size={14} /> : <RunIcon />}
              aria-label={`Run ${monitor.name} now`}
            >
              Run
            </Button>
          </span>
        </Tooltip>
      </TableCell>
    </TableRow>
  );
};

const MonitorsPage = () => {
  const theme = useTheme();
  const [snapshot, setSnapshot] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [runningId, setRunningId] = useState(null);
  const [permission, setPermission] = useState(alertPermission());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [snap, inc] = await Promise.all([getMonitors(), getMonitorIncidents(50)]);
      setSnapshot(snap);
      setIncidents(Array.isArray(inc?.incidents) ? inc.incidents : []);
      setError('');
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || 'Failed to load monitors');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [load]);

  const runNow = async (monitorId) => {
    setRunningId(monitorId);
    try {
      const res = await runMonitorNow(monitorId);
      setNotice(`${res.monitor.name}: ${res.result.ok ? 'passed' : 'failed'} in ${fmtMs(res.result.latency_ms)}`);
      await load();
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || 'Check failed to run');
    } finally {
      setRunningId(null);
    }
  };

  const testAlert = async () => {
    try {
      const res = await sendMonitorTestAlert();
      const delivered = Object.entries(res.delivery || {})
        .map(([channel, outcome]) => `${channel}: ${outcome}`)
        .join(', ');
      setNotice(delivered ? `Test alert sent (${delivered}).` : 'No external alert channel is configured yet — only this dashboard will alert.');
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || 'Test alert failed');
    }
  };

  const enableBrowserAlerts = async () => {
    setPermission(await requestAlertPermission());
  };

  const grouped = useMemo(() => {
    const monitors = snapshot?.monitors || [];
    const groups = {};
    monitors.forEach((m) => {
      (groups[m.channel] = groups[m.channel] || []).push(m);
    });
    return CHANNEL_ORDER.filter((c) => groups[c])
      .map((c) => [c, groups[c]])
      .concat(Object.entries(groups).filter(([c]) => !CHANNEL_ORDER.includes(c)));
  }, [snapshot]);

  const counts = snapshot?.counts || {};
  const overall = snapshot?.overall || 'unknown';
  const channels = snapshot?.alert_channels || {};
  const configuredChannels = Object.entries(channels).filter(([, on]) => on).map(([k]) => k);
  const openIncidents = snapshot?.open_incidents || [];

  return (
    <Box sx={{ display: 'flex' }}>
      <Sidebar />
      <Box
        sx={{
          flexGrow: 1,
          minWidth: 0,
          p: { xs: 2, md: 4 },
          backgroundColor: theme.palette.background.default,
          minHeight: '100vh',
        }}
      >
        <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h4" fontWeight="900" sx={{ letterSpacing: '-0.03em', display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <RadarIcon color="primary" fontSize="large" /> Channel Monitors
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
              Synthetic checks exercise every channel end to end, like a real consumer would, and alert the team when one breaks.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
            {permission !== 'granted' && permission !== 'unsupported' && (
              <Button variant="outlined" size="small" startIcon={<BellIcon />} onClick={enableBrowserAlerts} sx={{ borderRadius: 2 }}>
                Enable desktop alerts
              </Button>
            )}
            <Button variant="outlined" size="small" onClick={testAlert} sx={{ borderRadius: 2 }}>
              Send test alert
            </Button>
            <Button variant="outlined" size="small" startIcon={<RefreshIcon />} onClick={load} sx={{ borderRadius: 2 }}>
              Refresh
            </Button>
          </Stack>
        </Box>

        {loading && !snapshot && <LinearProgress sx={{ mb: 2, borderRadius: 2, height: 4 }} />}
        {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
        {notice && <Alert severity="info" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}

        {snapshot && (
          <Alert
            severity={overall === 'failing' ? 'error' : overall === 'degraded' ? 'warning' : overall === 'ok' ? 'success' : 'info'}
            sx={{ mb: 2.5 }}
          >
            {overall === 'failing' && `${counts.failing} channel check(s) are down. The team has been notified via: ${configuredChannels.join(', ')}.`}
            {overall === 'degraded' && `${counts.degraded} check(s) are slower than their target.`}
            {overall === 'ok' && 'All configured channels are operational.'}
            {overall === 'unknown' && 'Waiting for the first round of checks.'}
            {!snapshot.running && ' The monitor scheduler is not running on the backend (SYNTHETIC_MONITORS_ENABLED?).'}
          </Alert>
        )}

        <Grid container spacing={2} sx={{ mb: 2.5 }}>
          <Grid item xs={6} md={3}><StatCard label="Operational" value={counts.ok ?? '—'} accent={tokens.success} /></Grid>
          <Grid item xs={6} md={3}><StatCard label="Slow" value={counts.degraded ?? '—'} accent={tokens.gold} /></Grid>
          <Grid item xs={6} md={3}><StatCard label="Down" value={counts.failing ?? '—'} accent={tokens.danger} /></Grid>
          <Grid item xs={6} md={3}>
            <StatCard
              label="Alert channels"
              value={configuredChannels.length}
              hint={configuredChannels.join(' · ') || 'none'}
            />
          </Grid>
        </Grid>

        {grouped.map(([channel, monitors]) => (
          <Box key={channel} sx={{ mb: 3, border: `1px solid ${tokens.line}`, borderRadius: 1, bgcolor: tokens.paperElevated }}>
            <Box sx={{ px: 2, py: 1.25, borderBottom: `1px solid ${tokens.line}` }}>
              <Typography fontWeight={800} sx={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: '0.75rem', color: tokens.muted }}>
                {channel}
              </Typography>
            </Box>
            <TableContainer>
              <Table size="small" aria-label={`${channel} monitors`}>
                <TableHead>
                  <TableRow>
                    <TableCell>Check</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Recent checks</TableCell>
                    <TableCell align="right">Last</TableCell>
                    <TableCell align="right">p95 (24h)</TableCell>
                    <TableCell align="right">Uptime (24h)</TableCell>
                    <TableCell>Result</TableCell>
                    <TableCell />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {monitors.map((m) => (
                    <MonitorRow key={m.id} monitor={m} onRun={runNow} running={runningId === m.id} />
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        ))}

        <Box sx={{ border: `1px solid ${tokens.line}`, borderRadius: 1, bgcolor: tokens.paperElevated }}>
          <Box sx={{ px: 2, py: 1.25, borderBottom: `1px solid ${tokens.line}` }}>
            <Typography fontWeight={800} sx={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: '0.75rem', color: tokens.muted }}>
              Incidents {openIncidents.length ? `· ${openIncidents.length} open` : ''}
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small" aria-label="Monitor incidents">
              <TableHead>
                <TableRow>
                  <TableCell>Check</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Started</TableCell>
                  <TableCell>Resolved</TableCell>
                  <TableCell>Error</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {incidents.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5}>
                      <Typography variant="body2" color="text.secondary">No incidents since the backend last started.</Typography>
                    </TableCell>
                  </TableRow>
                )}
                {incidents.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell>
                      <Typography fontWeight={700} fontSize="0.85rem">{i.monitor_name}</Typography>
                      <Typography variant="caption" color="text.secondary">{i.channel}</Typography>
                    </TableCell>
                    <TableCell><StatusChip status={i.status === 'open' ? 'failing' : 'ok'} /></TableCell>
                    <TableCell>{fmtDateTime(i.started_at)}</TableCell>
                    <TableCell>{fmtDateTime(i.resolved_at)}</TableCell>
                    <TableCell><Typography variant="caption">{i.last_error}</Typography></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </Box>
    </Box>
  );
};

export default MonitorsPage;
