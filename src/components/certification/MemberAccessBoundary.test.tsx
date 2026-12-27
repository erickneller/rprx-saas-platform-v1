import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemberAccessBoundary } from './MemberAccessBoundary';
const access = vi.hoisted(() => ({ hasMemberAccess: false, isPending: false, error: null as Error | null, refetch: vi.fn() }));
vi.mock('@/hooks/useMemberAccess', () => ({ useMemberAccess: () => access }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'advisor' }, loading: false, signOut: vi.fn() }) }));
afterEach(() => { cleanup(); access.hasMemberAccess = false; access.isPending = false; access.error = null; });
function open(path = '/dashboard') {
  return render(<MemoryRouter initialEntries={[path]}><MemberAccessBoundary><Routes>
    <Route path="/dashboard" element={<div>Member dashboard</div>} />
    <Route path="/certification" element={<div>Advisor lessons</div>} />
  </Routes></MemberAccessBoundary></MemoryRouter>);
}
describe('member page boundary', () => {
  it('redirects certification-only users before rendering any member content', () => {
    open(); expect(screen.getByText('Advisor lessons')).toBeInTheDocument();
    expect(screen.queryByText('Member dashboard')).not.toBeInTheDocument();
  });
  it('preserves member access after an admin grant', () => {
    access.hasMemberAccess = true; open(); expect(screen.getByText('Member dashboard')).toBeInTheDocument();
  });
  it('fails closed when the account check fails', () => {
    access.error = new Error('offline'); open();
    expect(screen.queryByText('Member dashboard')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
  it('renders no member content before the check finishes', () => {
    access.isPending = true; open(); expect(screen.queryByText('Member dashboard')).not.toBeInTheDocument();
  });
});
