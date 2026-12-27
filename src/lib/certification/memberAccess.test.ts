import { describe, expect, it } from 'vitest';
import { certificationLoginPath, isCertificationOnlyAllowedPath } from './memberAccess';
import { getAuthPageDestination, getAuthPathForCurrentRoute } from '@/lib/authRedirect';

describe('certification-only access', () => {
  it.each(['/certification', '/certification/module/1', '/certification/profile', '/certification/invite/' + 'a'.repeat(64), '/complete-phone', '/reset-password', '/auth/callback', '/privacy', '/terms'])('allows advisor or account maintenance page %s', path => {
    expect(isCertificationOnlyAllowedPath(path)).toBe(true);
  });
  it.each(['/', '/dashboard', '/plans', '/assessment', '/profile', '/admin', '/join', '/auth', '/library', '/certification-fake'])('blocks member page %s', path => {
    expect(isCertificationOnlyAllowedPath(path)).toBe(false);
  });
  it('sends signed-out advisors to the dedicated sign-in and keeps their destination', () => {
    window.history.replaceState(null, '', '/certification/module/2?step=3');
    expect(getAuthPathForCurrentRoute()).toBe('/certification/login?next=%2Fcertification%2Fmodule%2F2%3Fstep%3D3');
    window.history.replaceState(null, '', '/dashboard');
    expect(getAuthPathForCurrentRoute()).toBe('/auth?next=%2Fdashboard');
    window.history.replaceState(null, '', '/');
  });
  it('makes a bookmarked advisor sign-in return directly to certification', () => {
    window.history.replaceState(null, '', '/certification/login');
    expect(getAuthPageDestination('/')).toBe('/certification');
    expect(certificationLoginPath('//external.example')).toBe('/certification/login?next=%2Fcertification');
    window.history.replaceState(null, '', '/');
  });
});
