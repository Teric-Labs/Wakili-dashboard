import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ObservabilityPage from './ObservabilityPage';
import {
  getEscalations,
  getObservabilityLogs,
  getObservabilitySummary,
  getObservabilityTrace,
} from '../services/api';

jest.mock('../services/api', () => ({
  getEscalations: jest.fn(),
  getObservabilitySummary: jest.fn(),
  getObservabilityLogs: jest.fn(),
  getObservabilityTrace: jest.fn(),
}));

const summary = {
  generated_at: 1700000000,
  window_seconds: 3600,
  totals: { total: 42, errors: 3, error_rate: 7.14 },
  services: [
    {
      name: 'backend',
      label: 'Wakilibot API',
      status: 'healthy',
      version: '0.1.0',
      uptime_seconds: 3600,
      metrics: {
        total: 30,
        errors: 2,
        p50_ms: 40,
        p95_ms: 120,
        p99_ms: 300,
        top_paths: [{ path: '/complaints', method: 'GET', p95_ms: 120 }],
        timeline: [{ t: 1700000000, requests: 4, errors: 1, p95_ms: 90 }],
      },
    },
    {
      name: 'agent',
      label: 'Wakilibot Agent',
      status: 'healthy',
      version: '8.3.0',
      uptime_seconds: 7200,
      metrics: { total: 12, errors: 1, p95_ms: 80 },
    },
  ],
  recent_errors: [
    {
      ts: 1700000000,
      service: 'backend',
      request_id: 'abc12345',
      method: 'GET',
      path: '/complaints',
      status: 500,
      duration_ms: 90,
      level: 'error',
    },
  ],
};

beforeEach(() => {
  getEscalations.mockResolvedValue([]);
  getObservabilitySummary.mockResolvedValue(summary);
  getObservabilityLogs.mockResolvedValue({ logs: [], count: 0 });
  getObservabilityTrace.mockResolvedValue({ events: [], count: 0 });
});

describe('ObservabilityPage', () => {
  it('renders service health and request totals', async () => {
    render(
      <ObservabilityPage />,
      { wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter> }
    );

    expect(await screen.findByText(/System Health & Observability/)).toBeInTheDocument();
    expect(await screen.findByText('Wakilibot API')).toBeInTheDocument();
    expect(screen.getAllByText('Wakilibot Agent').length).toBeGreaterThan(0);
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('7.14%')).toBeInTheDocument();
  });
});
