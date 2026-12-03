import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MonitorsPage from './MonitorsPage';
import {
  getMonitorIncidents,
  getMonitors,
  runMonitorNow,
  sendMonitorTestAlert,
} from '../services/api';

jest.mock('../services/api', () => ({
  getEscalations: jest.fn().mockResolvedValue([]),
  getMonitors: jest.fn(),
  getMonitorIncidents: jest.fn(),
  runMonitorNow: jest.fn(),
  sendMonitorTestAlert: jest.fn(),
}));

const now = Date.now() / 1000;

const snapshot = {
  overall: 'failing',
  running: true,
  counts: { ok: 1, degraded: 0, failing: 1, unknown: 0, skipped: 1 },
  alert_channels: { webhook: true, email: false, sms: false, dashboard: true },
  open_incidents: [{ id: 'inc-1' }],
  monitors: [
    {
      id: 'ussd.menu',
      name: 'USSD main menu',
      channel: 'USSD',
      description: 'Dials in.',
      status: 'failing',
      slo_ms: 2000,
      last_run: now - 30,
      last_result: { ts: now - 30, ok: false, latency_ms: 14000, detail: 'timed out after 14s' },
      uptime_24h: 97.5,
      p95_ms_24h: 900,
      history: [
        { ts: now - 90, ok: true, latency_ms: 800, detail: 'menu ok' },
        { ts: now - 30, ok: false, latency_ms: 14000, detail: 'timed out after 14s' },
      ],
    },
    {
      id: 'web.chat',
      name: 'Web chat answer',
      channel: 'Web chat',
      description: 'Asks a question.',
      status: 'ok',
      slo_ms: 8000,
      last_run: now - 10,
      last_result: { ts: now - 10, ok: true, latency_ms: 3200, detail: '400-char answer' },
      uptime_24h: 100,
      p95_ms_24h: 4100,
      history: [{ ts: now - 10, ok: true, latency_ms: 3200, detail: '400-char answer' }],
    },
    {
      id: 'sms.reply',
      name: 'SMS auto-reply',
      channel: 'SMS',
      description: 'Sends an SMS.',
      status: 'skipped',
      skip_reason: 'SYNTHETIC_CHECK_SECRET not set',
      slo_ms: 8000,
      history: [],
    },
  ],
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <MonitorsPage />
    </MemoryRouter>
  );

beforeEach(() => {
  getMonitors.mockResolvedValue(snapshot);
  getMonitorIncidents.mockResolvedValue({
    incidents: [
      {
        id: 'inc-1',
        monitor_name: 'USSD main menu',
        channel: 'USSD',
        status: 'open',
        started_at: now - 120,
        resolved_at: null,
        last_error: 'timed out after 14s',
      },
    ],
  });
});

test('shows every channel group, statuses and the outage banner', async () => {
  renderPage();
  expect(await screen.findByText(/channel check\(s\) are down/i)).toBeInTheDocument();
  expect(screen.getAllByText('USSD main menu').length).toBeGreaterThan(0);
  expect(screen.getByText('Web chat answer')).toBeInTheDocument();
  expect(screen.getByText('SYNTHETIC_CHECK_SECRET not set')).toBeInTheDocument();
  expect(screen.getAllByText('timed out after 14s').length).toBeGreaterThan(0);
  expect(screen.getByText(/1 open/)).toBeInTheDocument();
});

test('run-now triggers a single check and reports the result', async () => {
  runMonitorNow.mockResolvedValue({
    monitor: { name: 'Web chat answer' },
    result: { ok: true, latency_ms: 2500 },
  });
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: /run web chat answer now/i }));
  await waitFor(() => expect(runMonitorNow).toHaveBeenCalledWith('web.chat'));
  expect(await screen.findByText(/Web chat answer: passed/)).toBeInTheDocument();
});

test('test alert reports delivery per channel', async () => {
  sendMonitorTestAlert.mockResolvedValue({ delivery: { webhook: 'sent' } });
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: /send test alert/i }));
  expect(await screen.findByText(/webhook: sent/)).toBeInTheDocument();
});
