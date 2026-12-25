import { describe, expect, it } from 'vitest';
import { buildCertificationInviteUrl, inviteListStatus, isInviteEmail, isInviteToken, normalizeInviteEmail } from './invite';

const token = 'a'.repeat(64);

describe('certification invitation links', () => {
  it('builds a link on the live site that carries the invitation', () => {
    expect(buildCertificationInviteUrl(token)).toBe(`https://app.rprx4life.com/certification/invite/${token}`);
  });
  it('rejects anything that is not an invitation token', () => {
    expect(isInviteToken(token)).toBe(true);
    for (const bad of ['', undefined, 'abc', '../admin', `${token}?x=1`, 'Z'.repeat(64)]) expect(isInviteToken(bad)).toBe(false);
  });
  it('ties a link to one email address, compared without case or spaces', () => {
    expect(normalizeInviteEmail('  Pat@Example.COM ')).toBe('pat@example.com');
    expect(isInviteEmail('pat@example.com')).toBe(true);
    for (const bad of ['', 'pat', 'pat@', 'pat@example', 'a b@example.com']) expect(isInviteEmail(bad)).toBe(false);
  });
  it('shows whether a link is waiting, used or expired', () => {
    const now = new Date('2026-12-25T00:00:00Z');
    expect(inviteListStatus({ redeemed_at: null, expires_at: '2027-01-24T00:00:00Z' }, now)).toBe('Waiting');
    expect(inviteListStatus({ redeemed_at: null, expires_at: '2026-12-24T00:00:00Z' }, now)).toBe('Expired');
    expect(inviteListStatus({ redeemed_at: '2026-12-20T00:00:00Z', expires_at: '2026-12-24T00:00:00Z' }, now)).toBe('Used');
  });
});
