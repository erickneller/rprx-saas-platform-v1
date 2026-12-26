import { describe, expect, it } from 'vitest';
import { getAuthCallbackUrl, pendingOAuthDestination } from '@/lib/authRedirect';

describe('Google sign-in return', () => {
  it('uses the fixed callback address with no query, even when heading to an invitation', () => {
    window.history.replaceState(null, '', '/auth?next=%2Fcertification%2Finvite%2Fabc');
    expect(getAuthCallbackUrl()).toBe(`${window.location.origin}/auth/callback`);
    window.history.replaceState(null, '', '/');
  });

  it('remembers the page to open after sign-in for a short time only', () => {
    const now = 1_800_000_000_000;
    const raw = JSON.stringify({ next: '/certification/invite/abc', at: now - 60_000 });
    expect(pendingOAuthDestination(raw, now)).toBe('/certification/invite/abc');
    expect(pendingOAuthDestination(raw, now + 11 * 60_000)).toBeNull();
  });

  it('ignores missing, broken or off-site destinations', () => {
    const now = 1_800_000_000_000;
    expect(pendingOAuthDestination(null, now)).toBeNull();
    expect(pendingOAuthDestination('not json', now)).toBeNull();
    expect(pendingOAuthDestination(JSON.stringify({ next: '//evil.example', at: now }), now)).toBeNull();
    expect(pendingOAuthDestination(JSON.stringify({ next: 'https://evil.example', at: now }), now)).toBeNull();
  });
});
