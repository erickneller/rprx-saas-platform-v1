import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CertificationAccessGuard } from './CertificationAccessGuard';

const access = vi.hoisted(() => ({ approved: false, isLoading: false, error: null as Error | null }));
vi.mock('@/hooks/useCertificationAccess', () => ({ useCertificationAccess: () => access }));
vi.mock('@/components/layout/AuthenticatedLayout', () => ({ AuthenticatedLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
afterEach(() => { cleanup(); access.approved = false; access.isLoading = false; access.error = null; });
const open = () => render(<MemoryRouter><CertificationAccessGuard><div>Private certification lesson</div></CertificationAccessGuard></MemoryRouter>);

describe('approval-only certification', () => {
  it('does not render lessons for an unapproved signed-in member', () => {
    open();
    expect(screen.getByRole('heading', { name: 'Approval required' })).toBeInTheDocument();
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