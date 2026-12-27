import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CertificationAccessGuard } from './CertificationAccessGuard';

const profile = vi.hoisted(() => ({ phone: '5555555555' }));
const access = vi.hoisted(() => ({ approved: false, isLoading: false, error: null as Error | null }));
vi.mock('@/hooks/useCertificationAccess', () => ({ useCertificationAccess: () => access }));
vi.mock('@/hooks/useProfile', () => ({ useProfile: () => ({ profile, isLoading: false }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ signOut: vi.fn() }) }));
vi.mock('@/components/certification/CertificationLayout', () => ({ CertificationLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
afterEach(() => { cleanup(); access.approved = false; access.isLoading = false; access.error = null; profile.phone = '5555555555'; });
const open = () => render(<MemoryRouter><CertificationAccessGuard><div>Private certification lesson</div></CertificationAccessGuard></MemoryRouter>);

describe('approval-only certification', () => {
  it('does not render lessons for an unapproved signed-in member', () => {
    open();
    expect(screen.getByRole('heading', { name: 'Approval required' })).toBeInTheDocument();
    expect(screen.queryByText('Private certification lesson')).not.toBeInTheDocument();
  });
  it('requires a phone number when returning directly to certification', () => {
    access.approved = true; profile.phone = '';
    render(<MemoryRouter initialEntries={['/certification']}><Routes>
      <Route path="/certification" element={<CertificationAccessGuard><div>Private certification lesson</div></CertificationAccessGuard>} />
      <Route path="/complete-phone" element={<div>Required phone capture</div>} />
    </Routes></MemoryRouter>);
    expect(screen.getByText('Required phone capture')).toBeInTheDocument();
    expect(screen.queryByText('Private certification lesson')).not.toBeInTheDocument();
  });
  it('renders lessons after explicit approval', () => {
    access.approved = true; open();
    expect(screen.getByText('Private certification lesson')).toBeInTheDocument();
  });
  it('fails closed when approval cannot be verified', () => {
    access.error = new Error('Unavailable'); open();
    expect(screen.queryByText('Private certification lesson')).not.toBeInTheDocument();
  });
  it('hides lessons while checking approval', () => {
    access.isLoading = true; open();
    expect(screen.queryByText('Private certification lesson')).not.toBeInTheDocument();
  });
  it('removes lesson access when approval is revoked', () => {
    access.approved = true;
    const view = open();
    access.approved = false;
    view.rerender(<MemoryRouter><CertificationAccessGuard><div>Private certification lesson</div></CertificationAccessGuard></MemoryRouter>);
    expect(screen.queryByText('Private certification lesson')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Approval required' })).toBeInTheDocument();
  });
});