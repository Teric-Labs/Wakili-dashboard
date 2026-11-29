import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  Drawer,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import {
  CheckCircle as HealthyIcon,
  Close as CloseIcon,
  CloudOff as DownIcon,
  ErrorOutline as ErrorIcon,
  MonitorHeart as HealthIcon,
  ReceiptLong as RequestsIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
  Speed as SpeedIcon,
  Timeline as TimelineIcon,
} from '@mui/icons-material';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Sidebar from '../Layout/Sidebar';
import StatCard from './StatCard';
import { tokens } from '../../theme/tokens';
import {
  getObservabilityLogs,
  getObservabilitySummary,
  getObservabilityTrace,
} from '../services/api';

const fmtTime = (ts) => (ts ? new Date(ts * 1000).toLocaleTimeString() : '—');
const fmtDateTime = (ts) => (ts ? new Date(ts * 1000).toLocaleString() : '—');
const fmtMs = (value) => (value == null ? '—' : `${Number(value).toFixed(0)} ms`);
const fmtUptime = (seconds) => {
  if (seconds == null) return '—';
  const s = Math.max(0, Math.round(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m`;
};

const serviceColor = (status) => {
  if (status === 'healthy') return tokens.success;
  if (status === 'degraded') return tokens.gold;
  return tokens.danger;
};

const levelColor = (level) => {
  if (level === 'error') return tokens.danger;
  if (level === 'warning') return tokens.gold;
  return tokens.success;
};

const statusColor = (status) => {
  if (status >= 500) return tokens.danger;
  if (status >= 400) return tokens.gold;
  return tokens.success;
};

const ObservabilityPage = () => {
  const theme = useTheme();
  const [summary, setSummary] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [error, setError] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [filters, setFilters] = useState({ service: 'all', level: 'all', q: '' });
  const [searchInput, setSearchInput] = useState('');
  const [trace, setTrace] = useState({
    open: false,
    requestId: '',
    events: [],
    loading: false,
    error: '',
  });

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getObservabilitySummary(3600);
      setSummary(data);
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || 'Failed to load service health');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLogs = useCallback(async (nextFilters = filters) => {
    setLogsLoading(true);
    try {
      const data = await getObservabilityLogs({ ...nextFilters, limit: 100 });
      setLogs(Array.isArray(data?.logs) ? data.logs : []);
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || 'Failed to load request logs');
    } finally {
      setLogsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  useEffect(() => {
    loadLogs(filters);
  }, [filters, loadLogs]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(() => {
      fetchSummary();
      loadLogs();
    }, 15000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchSummary, loadLogs]);

  const applyFilters = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const submitSearch = (event) => {
    event.preventDefault();
    applyFilters({ q: searchInput.trim() });
  };

  const openTrace = async (requestId) => {
    setTrace({ open: true, requestId, events: [], loading: true, error: '' });
    try {
      const data = await getObservabilityTrace(requestId);
      setTrace({
        open: true,
        requestId,
        events: Array.isArray(data?.events) ? data.events : [],
        loading: false,
        error: '',
      });
    } catch (e) {
      setTrace((prev) => ({
        ...prev,
        loading: false,
        error: e?.response?.data?.detail || e.message || 'Failed to load trace',
      }));
    }
  };

  const services = Array.isArray(summary?.services) ? summary.services : [];
  const backendMetrics = services.find((s) => s.name === 'backend')?.metrics || null;
  const timeline = useMemo(
    () =>
      (backendMetrics?.timeline || []).map((bucket) => ({
        ...bucket,
        time: fmtTime(bucket.t),
      })),
    [backendMetrics]
  );
  const recentErrors = Array.isArray(summary?.recent_errors) ? summary.recent_errors : [];
  const totals = summary?.totals || {};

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
        <Box
          sx={{
            mb: 3,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 2,
          }}
        >
          <Box>
            <Typography
              variant="h4"
              fontWeight="900"
              sx={{ letterSpacing: '-0.03em', display: 'flex', alignItems: 'center', gap: 1.5 }}
            >
              <HealthIcon color="primary" fontSize="large" /> System Health & Observability
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
              Live request logs, latency and traces for the web app, API and Wakilibot agent.
              Every response carries an <code>X-Request-ID</code> you can paste into the search box.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Button
              variant={autoRefresh ? 'contained' : 'outlined'}
              size="small"
              onClick={() => setAutoRefresh((v) => !v)}
              sx={{ borderRadius: 2 }}
            >
              {autoRefresh ? 'Auto-refresh on' : 'Auto-refresh off'}
            </Button>
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={() => {
                fetchSummary();
                loadLogs();
              }}
              size="small"
              sx={{ border: `1px solid ${theme.palette.divider}`, borderRadius: 2 }}
            >
              Refresh
            </Button>
          </Stack>
        </Box>

        {loading && <LinearProgress sx={{ mb: 2, borderRadius: 2, height: 4 }} />}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        <Grid container spacing={2} sx={{ mb: 2.5 }}>
          {services.map((svc) => {
            const color = serviceColor(svc.status);
            const metrics = svc.metrics || {};
            return (
              <Grid item xs={12} sm={6} md={3} key={svc.name}>
                <Card sx={{ p: 2.25, height: '100%' }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                    <Box>
                      <Typography variant="subtitle2" fontWeight="800">
                        {svc.label || svc.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        v{svc.version || '—'} · up {fmtUptime(svc.uptime_seconds)}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      icon={svc.status === 'healthy' ? <HealthyIcon /> : <DownIcon />}
                      label={svc.status}
                      sx={{ bgcolor: color, color: '#fff', fontWeight: 700, textTransform: 'capitalize' }}
                    />
                  </Stack>
                  <Divider sx={{ my: 1.5 }} />
                  <Stack direction="row" spacing={2}>
                    <Box>
                      <Typography variant="caption" color="text.secondary">Requests</Typography>
                      <Typography fontWeight="800">{(metrics.total ?? 0).toLocaleString()}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">Errors</Typography>
                      <Typography fontWeight="800" sx={{ color: (metrics.errors ?? 0) ? tokens.danger : tokens.success }}>
                        {(metrics.errors ?? 0).toLocaleString()}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">p95</Typography>
                      <Typography fontWeight="800">{fmtMs(metrics.p95_ms)}</Typography>
                    </Box>
                  </Stack>
                </Card>
              </Grid>
            );
          })}
        </Grid>

        <Grid container spacing={2} sx={{ mb: 2.5 }}>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              label="Requests (1h)"
              value={(totals.total ?? 0).toLocaleString()}
              hint="Backend + agent, metadata only"
              icon={<RequestsIcon fontSize="small" />}
              accent={tokens.navy}
              accentSoft="rgba(11, 31, 58, 0.08)"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              label="Error rate"
              value={`${Number(totals.error_rate ?? 0).toFixed(2)}%`}
              hint={`${(totals.errors ?? 0).toLocaleString()} failed requests`}
              icon={<ErrorIcon fontSize="small" />}
              accent={(totals.errors ?? 0) ? tokens.danger : tokens.success}
              accentSoft={(totals.errors ?? 0) ? 'rgba(155, 44, 44, 0.1)' : 'rgba(47, 107, 79, 0.12)'}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              label="p95 latency"
              value={fmtMs(backendMetrics?.p95_ms)}
              hint={`p50 ${fmtMs(backendMetrics?.p50_ms)} · p99 ${fmtMs(backendMetrics?.p99_ms)}`}
              icon={<SpeedIcon fontSize="small" />}
              accent={tokens.navyMid}
              accentSoft="rgba(20, 52, 92, 0.1)"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              label="Slowest path"
              value={backendMetrics?.top_paths?.[0]?.p95_ms != null ? fmtMs(backendMetrics.top_paths[0].p95_ms) : '—'}
              hint={backendMetrics?.top_paths?.[0]?.path || 'No traffic recorded yet'}
              icon={<TimelineIcon fontSize="small" />}
              accent={tokens.gold}
              accentSoft="rgba(184, 134, 11, 0.12)"
            />
          </Grid>
        </Grid>

        <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
          <Grid item xs={12} md={7}>
            <Card sx={{ p: 2.5, height: '100%' }}>
              <Typography variant="subtitle1" fontWeight="800" sx={{ mb: 1 }}>
                REQUEST VOLUME & ERRORS (LAST HOUR)
              </Typography>
              {timeline.length ? (
                <Box sx={{ width: '100%', height: 260 }}>
                  <ResponsiveContainer>
                    <AreaChart data={timeline} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={tokens.line} />
                      <XAxis dataKey="time" tick={{ fontSize: 11 }} minTickGap={24} />
                      <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                      <ChartTooltip />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey="requests"
                        name="Requests"
                        stroke={tokens.navy}
                        fill="rgba(11, 31, 58, 0.12)"
                      />
                      <Area
                        type="monotone"
                        dataKey="errors"
                        name="Errors"
                        stroke={tokens.danger}
                        fill="rgba(155, 44, 44, 0.12)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
                  No requests recorded in the last hour.
                </Typography>
              )}
            </Card>
          </Grid>
          <Grid item xs={12} md={5}>
            <Card sx={{ p: 2.5, height: '100%' }}>
              <Typography variant="subtitle1" fontWeight="800" sx={{ mb: 1 }}>
                RECENT ERRORS
              </Typography>
              {recentErrors.length ? (
                <Stack spacing={1} sx={{ maxHeight: 260, overflow: 'auto' }}>
                  {recentErrors.map((entry, index) => (
                    <Box
                      key={`${entry.request_id}-${entry.ts}-${index}`}
                      sx={{
                        p: 1.25,
                        border: `1px solid ${tokens.line}`,
                        borderRadius: 1,
                        bgcolor: tokens.paperElevated,
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                        <Typography variant="caption" fontWeight="800" sx={{ color: tokens.danger }}>
                          {entry.status} · {entry.service}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {fmtTime(entry.ts)}
                        </Typography>
                      </Stack>
                      <Typography variant="body2" fontWeight="700" noWrap>
                        {entry.method} {entry.path}
                      </Typography>
                      <Button
                        size="small"
                        sx={{ p: 0, mt: 0.25, fontSize: '0.7rem', textTransform: 'none' }}
                        onClick={() => openTrace(entry.request_id)}
                      >
                        trace {entry.request_id}
                      </Button>
                    </Box>
                  ))}
                </Stack>
              ) : (
                <Stack alignItems="center" justifyContent="center" sx={{ py: 6 }} spacing={1}>
                  <HealthyIcon sx={{ color: tokens.success, fontSize: 36 }} />
                  <Typography variant="body2" color="text.secondary">
                    No errors recorded. All services look healthy.
                  </Typography>
                </Stack>
              )}
            </Card>
          </Grid>
        </Grid>

        <Card sx={{ p: 2.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5} sx={{ mb: 2 }}>
            <Typography variant="subtitle1" fontWeight="800">
              REQUEST LOGS
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
              <FormControl size="small" sx={{ minWidth: 130 }}>
                <InputLabel>Service</InputLabel>
                <Select
                  label="Service"
                  value={filters.service}
                  onChange={(e) => applyFilters({ service: e.target.value })}
                >
                  <MenuItem value="all">All services</MenuItem>
                  <MenuItem value="backend">Backend</MenuItem>
                  <MenuItem value="agent">Agent</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel>Level</InputLabel>
                <Select
                  label="Level"
                  value={filters.level}
                  onChange={(e) => applyFilters({ level: e.target.value })}
                >
                  <MenuItem value="all">All levels</MenuItem>
                  <MenuItem value="info">Info</MenuItem>
                  <MenuItem value="error">Error</MenuItem>
                </Select>
              </FormControl>
              <Box component="form" onSubmit={submitSearch} sx={{ display: 'flex', gap: 1 }}>
                <TextField
                  size="small"
                  placeholder="Request ID, path or status"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  sx={{ minWidth: 230 }}
                />
                <IconButton type="submit" size="small" aria-label="Search logs">
                  <SearchIcon />
                </IconButton>
              </Box>
            </Stack>
          </Stack>

          {logsLoading && <LinearProgress sx={{ mb: 1, height: 3 }} />}
          <TableContainer sx={{ maxHeight: 460 }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Time</TableCell>
                  <TableCell>Service</TableCell>
                  <TableCell>Level</TableCell>
                  <TableCell>Request</TableCell>
                  <TableCell align="right">Status</TableCell>
                  <TableCell align="right">Duration</TableCell>
                  <TableCell>Request ID</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {logs.length ? (
                  logs.map((entry, index) => (
                    <TableRow hover key={`${entry.request_id}-${entry.ts}-${index}`}>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtTime(entry.ts)}</TableCell>
                      <TableCell sx={{ textTransform: 'capitalize' }}>{entry.service}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={entry.level}
                          sx={{ bgcolor: levelColor(entry.level), color: '#fff', fontWeight: 700, height: 20 }}
                        />
                      </TableCell>
                      <TableCell sx={{ maxWidth: 320 }}>
                        <Typography variant="body2" noWrap title={`${entry.method} ${entry.path}`}>
                          {entry.method} {entry.path}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="body2" fontWeight="800" sx={{ color: statusColor(entry.status) }}>
                          {entry.status}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">{fmtMs(entry.duration_ms)}</TableCell>
                      <TableCell>
                        <Tooltip title="Open the cross-service trace">
                          <Button
                            size="small"
                            sx={{ p: 0, textTransform: 'none', fontFamily: 'monospace', fontSize: '0.72rem' }}
                            onClick={() => openTrace(entry.request_id)}
                          >
                            {entry.request_id}
                          </Button>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                      <Typography variant="body2" color="text.secondary">
                        No requests match these filters yet.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Box>

      <Drawer anchor="right" open={trace.open} onClose={() => setTrace((t) => ({ ...t, open: false }))}>
        <Box sx={{ width: { xs: '90vw', sm: 540 }, p: 3 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Box>
              <Typography variant="h6" fontWeight="800">
                Request trace
              </Typography>
              <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                {trace.requestId}
              </Typography>
            </Box>
            <IconButton onClick={() => setTrace((t) => ({ ...t, open: false }))}>
              <CloseIcon />
            </IconButton>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Every backend and agent event recorded for this correlation ID, oldest first.
          </Typography>
          <Divider sx={{ mb: 2 }} />
          {trace.loading && <LinearProgress sx={{ mb: 2 }} />}
          {trace.error && <Alert severity="error" sx={{ mb: 2 }}>{trace.error}</Alert>}
          {!trace.loading && !trace.error && !trace.events.length && (
            <Alert severity="info">
              No events found for this ID. The buffer keeps the last 2,000 requests per service.
            </Alert>
          )}
          <Stack spacing={1.5}>
            {trace.events.map((event, index) => (
              <Box
                key={`${event.service}-${event.ts}-${index}`}
                sx={{
                  p: 1.5,
                  border: `1px solid ${tokens.line}`,
                  borderLeft: `4px solid ${levelColor(event.level)}`,
                  borderRadius: 1,
                  bgcolor: tokens.paperElevated,
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                  <Chip
                    size="small"
                    label={event.service}
                    sx={{ textTransform: 'capitalize', fontWeight: 700 }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    {fmtDateTime(event.ts)}
                  </Typography>
                </Stack>
                <Typography variant="body2" fontWeight="800" sx={{ mt: 0.75 }}>
                  {event.method} {event.path}
                </Typography>
                <Stack direction="row" spacing={2} sx={{ mt: 0.5 }}>
                  <Typography variant="caption">
                    status <strong style={{ color: statusColor(event.status) }}>{event.status}</strong>
                  </Typography>
                  <Typography variant="caption">
                    duration <strong>{fmtMs(event.duration_ms)}</strong>
                  </Typography>
                  <Typography variant="caption" sx={{ textTransform: 'capitalize' }}>
                    {event.level}
                  </Typography>
                </Stack>
                {event.message ? (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                    {event.message}
                  </Typography>
                ) : null}
              </Box>
            ))}
          </Stack>
        </Box>
      </Drawer>
    </Box>
  );
};

export default ObservabilityPage;
