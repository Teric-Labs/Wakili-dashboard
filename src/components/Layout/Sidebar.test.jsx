import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Sidebar from './Sidebar';
import { getDashboardOverview, getEscalations } from '../services/api';
import { notifyEscalationsChanged } from '../../utils/escalationEvents';
import { notifyClaimsChanged } from '../../utils/caseEvents';

// Sidebar fetches the open-escalations count for its notification badge -
// mock the api module so this test never touches real axios/network (see
// App.test.js for the same pattern).
//
// The resolved value is set in beforeEach, not in the factory below:
// react-scripts' jest config sets resetMocks: true, which clears a mock's
// configured implementation before every test. A .mockResolvedValue() called
// only once here in the factory would be wiped out before the test body
// runs, leaving getEscalations() returning undefined instead of a promise.
jest.mock('../services/api', () => ({
  getEscalations: jest.fn(),
  getDashboardOverview: jest.fn(),
}));

beforeEach(() => {
  getEscalations.mockResolvedValue([]);
  getDashboardOverview.mockResolvedValue({ pending_review: 0 });
});

// The mobile drawer is rendered with ModalProps={{ keepMounted: true }}, so its
// content stays in the DOM alongside the permanent desktop drawer - every nav
// link legitimately appears twice. Tests use getAllByRole/getAllByText
// throughout rather than assume a single match.
const renderSidebar = (initialRoute = '/') =>
  render(<Sidebar />, { wrapper: ({ children }) => <MemoryRouter initialEntries={[initialRoute]}>{children}</MemoryRouter> });

describe('Sidebar', () => {
  it('renders the CTDRU Portal brand and all eight main-menu links', () => {
    renderSidebar();

    expect(screen.getAllByText('CTDRU PORTAL').length).toBeGreaterThan(0);

    const expectedLinks = [
      ['Dashboard', '/'],
      ['Disputes & Claims', '/complaints'],
      ['Intake Channels', '/channels'],
      ['Wakilibot Insights', '/ai-agent'],
      ['Escalations & Compliance', '/escalations'],
      ['Legal & Policy Archive', '/documents'],
      ['Audit & Security Logs', '/audit-logs'],
      ['System Health', '/observability'],
    ];
    for (const [name, path] of expectedLinks) {
      const links = screen.getAllByRole('link', { name });
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) {
        expect(link).toHaveAttribute('href', path);
      }
    }
  });

  it('marks the nav item matching the current route as selected', () => {
    renderSidebar('/complaints');

    const selectedLinks = screen.getAllByRole('link', { name: 'Disputes & Claims' });
    for (const link of selectedLinks) {
      expect(link.className).toMatch(/Mui-selected/);
    }

    const dashboardLinks = screen.getAllByRole('link', { name: 'Dashboard' });
    for (const link of dashboardLinks) {
      expect(link.className).not.toMatch(/Mui-selected/);
    }
  });

  it('updates the open-escalations count right after an escalation changes', async () => {
    getEscalations.mockResolvedValueOnce([{ id: 'e1' }, { id: 'e2' }]).mockResolvedValue([{ id: 'e2' }]);
    renderSidebar('/escalations');

    expect((await screen.findAllByText('2 New')).length).toBeGreaterThan(0);

    // e.g. "Mark resolved" on the escalations page - same route, no navigation.
    act(() => notifyEscalationsChanged());

    await waitFor(() => expect(screen.getAllByText('1 New').length).toBeGreaterThan(0));
    expect(screen.queryByText('2 New')).toBeNull();
    expect(getEscalations).toHaveBeenLastCalledWith({ status: 'open' });
  });

  it('polls the count so new escalations appear without navigating', async () => {
    jest.useFakeTimers();
    try {
      getEscalations.mockResolvedValueOnce([]).mockResolvedValue([{ id: 'new' }]);
      renderSidebar('/');
      await act(async () => {
        jest.advanceTimersByTime(60 * 1000);
      });
      await waitFor(() => expect(screen.getAllByText('1 New').length).toBeGreaterThan(0));
    } finally {
      jest.useRealTimers();
    }
  });

  it('updates the open-claims count on Disputes & Claims right after a claim is resolved', async () => {
    getDashboardOverview
      .mockResolvedValueOnce({ pending_review: 3 })
      .mockResolvedValue({ pending_review: 2 });
    renderSidebar('/complaints');

    expect((await screen.findAllByText('3 open')).length).toBeGreaterThan(0);

    // ComplaintsPage calls this after "resolved" - same route, no navigation.
    act(() => notifyClaimsChanged());

    await waitFor(() => expect(screen.getAllByText('2 open').length).toBeGreaterThan(0));
    expect(screen.queryByText('3 open')).toBeNull();
  });

  it('hides the open-claims count when nothing is open', async () => {
    getDashboardOverview.mockResolvedValue({ pending_review: 0 });
    renderSidebar('/complaints');
    await waitFor(() => expect(getDashboardOverview).toHaveBeenCalled());
    expect(screen.queryByText(/ open$/)).toBeNull();
  });
});
