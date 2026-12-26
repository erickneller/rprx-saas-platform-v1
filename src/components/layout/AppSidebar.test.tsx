import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';

const state = vi.hoisted(() => ({ approved: false, rows: [] as any[] }));
vi.mock('@/hooks/useCertificationAccess', () => ({ useCertificationAccess: () => ({ approved: state.approved }) }));
vi.mock('@/hooks/useAdmin', () => ({ useAdmin: () => ({ isAdmin: false }) }));
vi.mock('@/hooks/useLibraryAdmin', () => ({ useLibraryAdmin: () => ({ isLibraryAdmin: false }) }));
vi.mock('@/hooks/useFeatureFlag', () => ({ useFeatureFlag: () => ({ enabled: false }) }));
vi.mock('@/hooks/useCompany', () => ({ useCompany: () => ({ membership: null }) }));
vi.mock('@/hooks/useAdvisorLink', () => ({ useAdvisorLink: () => ({ enabled: false }) }));
vi.mock('@/hooks/useSubscription', () => ({ useSubscription: () => ({ tier: 'free', isLoading: false }) }));
vi.mock('@/contexts/UpgradeGateContext', () => ({ useUpgradeGate: () => ({ isLocked: () => false, requireUpgrade: vi.fn() }) }));
vi.mock('@/hooks/useSidebarConfig', () => ({ useSidebarConfig: () => ({
  rows: state.rows, orphanItems: state.rows, sections: [], itemsBySection: new Map(), isVisible: () => true,
}) }));
vi.mock('@/components/gamification/GamificationScoreCard', () => ({ GamificationScoreCard: () => null }));
vi.mock('@/components/gamification/StreakCounter', () => ({ StreakCounter: () => null }));

const tree = () => <MemoryRouter><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>;
afterEach(() => { cleanup(); state.approved = false; state.rows = []; });

describe('permanent certification navigation', () => {
  it('offers approved users a return link without requiring completed certification or menu configuration', () => {
    state.approved = true;
    render(tree());
    expect(screen.getByRole('link', { name: 'Advisor Certification' })).toHaveAttribute('href', '/certification');
  });
  it('hides the link for users without certification approval', () => {
    render(tree());
    expect(screen.queryByRole('link', { name: 'Advisor Certification' })).not.toBeInTheDocument();
  });
  it('removes the return link if approval is revoked', () => {
    state.approved = true;
    const view = render(tree());
    state.approved = false;
    view.rerender(tree());
    expect(screen.queryByRole('link', { name: 'Advisor Certification' })).not.toBeInTheDocument();
  });
  it('does not duplicate an existing configured certification overview link', () => {
    state.approved = true;
    state.rows = [{ id: 'item:certification', label: 'Advisor Certification', url: '/certification', link_type: 'route', required_tier: 'free' }];
    render(tree());
    expect(screen.getAllByRole('link', { name: 'Advisor Certification' })).toHaveLength(1);
  });
});