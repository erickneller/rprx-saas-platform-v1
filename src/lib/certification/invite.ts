// Personal certification invitation links. The link only opens the door for the
// email it was created for; the database function decides, never the browser.
const PRODUCTION_ORIGIN = 'https://app.rprx4life.com';
const TOKEN_PATTERN = /^[a-f0-9]{32,128}$/;

export type InviteRedeemStatus =
  | 'ok'
  | 'invalid'
  | 'expired'
  | 'used'
  | 'wrong_email'
  | 'email_not_confirmed'
  | 'profile_missing';

export function isInviteToken(value: string | undefined | null): value is string {
  return !!value && TOKEN_PATTERN.test(value);
}

export function certificationInvitePath(token: string) {
  return `/certification/invite/${token}`;
}

export function buildCertificationInviteUrl(token: string) {
  return new URL(certificationInvitePath(token), PRODUCTION_ORIGIN).toString();
}

export function normalizeInviteEmail(value: string) {
  return value.trim().toLowerCase();
}

export function isInviteEmail(value: string) {
  const email = normalizeInviteEmail(value);
  return email.length <= 320 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}

export type InviteListStatus = 'Used' | 'Expired' | 'Waiting';

export function inviteListStatus(invite: { redeemed_at: string | null; expires_at: string }, now = new Date()): InviteListStatus {
  if (invite.redeemed_at) return 'Used';
  return new Date(invite.expires_at).getTime() <= now.getTime() ? 'Expired' : 'Waiting';
}
