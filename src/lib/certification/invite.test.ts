import { describe, expect, it } from 'vitest';
import { buildCertificationFormUrl, buildCertificationInviteUrl, certificationInviteEmail, formLinkListStatus, inviteListStatus, isInviteEmail, isInviteToken, normalizeInviteEmail, readCertificationFormToken } from './invite';

const token = 'a'.repeat(64);

describe('certification invitation links', () => {
  it('builds a link on the live site that carries the invitation', () => {
    expect(buildCertificationInviteUrl(token)).toBe(`https://app.rprx4life.com/certification/invite/${token}`);
  });
  it('rejects anything that is not an invitation token', () => {
    expect(isInviteToken(token)).toBe(true);
    for (const bad of ['', undefined, 'abc', '../admin', `${token}?x=1`, 'Z'.repeat(64)]) expect(isInviteToken(bad)).toBe(false);
  });
  it('keeps private form credentials out of the request URL and requires a complete key', () => {
    const url = new URL(buildCertificationFormUrl(token));
    expect(url.pathname).toBe('/certification/invite-form');
    expect(url.search).toBe('');
    expect(readCertificationFormToken(url.hash)).toBe(token);
    for (const bad of ['', '#key=abc', '#key=' + 'Z'.repeat(64), '#key=' + 'a'.repeat(128)]) {
      expect(readCertificationFormToken(bad)).toBeNull();
    }
  });
  it('creates the same copyable email for both invitation forms', () => {
    const draft = certificationInviteEmail('pat@example.com', token);
    expect(draft.body).toContain(buildCertificationInviteUrl(token));
    expect(draft.body).toContain('sign in with pat@example.com');
    expect(draft.body).toContain('create your certification account');
    expect(draft.body).toContain('https://app.rprx4life.com/certification/login');
    expect(draft.body.indexOf(buildCertificationInviteUrl(token))).toBeLessThan(draft.body.indexOf('/certification/login'));
    expect(draft.body).not.toContain('create a free account');
  });
  it('ties a link to one email address, compared without case or spaces', () => {
    expect(normalizeInviteEmail('  Pat@Example.COM ')).toBe('pat@example.com');
    expect(isInviteEmail('pat@example.com')).toBe(true);
    for (const bad of ['', 'pat', 'pat@', 'pat@example', 'a b@example.com']) expect(isInviteEmail(bad)).toBe(false);
  });
  it('keeps non-expiring private form links active until revoked', () => {
    const now = new Date('2026-12-25T00:00:00Z');
    expect(formLinkListStatus({ revoked_at: null, expires_at: null }, now)).toBe('Active');
    expect(formLinkListStatus({ revoked_at: null, expires_at: '2026-12-24T00:00:00Z' }, now)).toBe('Expired');
    expect(formLinkListStatus({ revoked_at: null, expires_at: '2026-12-26T00:00:00Z' }, now)).toBe('Active');
    expect(formLinkListStatus({ revoked_at: '2026-12-20T00:00:00Z', expires_at: null }, now)).toBe('Revoked');
  });
  it('shows whether a link is waiting, used or expired', () => {
    const now = new Date('2026-12-25T00:00:00Z');
    expect(inviteListStatus({ redeemed_at: null, expires_at: '2027-01-24T00:00:00Z' }, now)).toBe('Waiting');
    expect(inviteListStatus({ redeemed_at: null, expires_at: '2026-12-24T00:00:00Z' }, now)).toBe('Expired');
    expect(inviteListStatus({ redeemed_at: '2026-12-20T00:00:00Z', expires_at: '2026-12-24T00:00:00Z' }, now)).toBe('Used');
  });
});
