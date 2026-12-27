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

export function buildCertificationFormUrl(token: string) {
  // Fragment credentials are not sent in page requests or Referer headers.
  return `${PRODUCTION_ORIGIN}/certification/invite-form#key=${token}`;
}

export function readCertificationFormToken(hash: string): string | null {
  const value = new URLSearchParams(hash.replace(/^#/, '')).get('key');
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

export function certificationInviteEmail(email: string, token: string) {
  return {
    subject: 'Your invitation to become an RPRx Certified Advisor',
    body: `Hi,\n\nYou're invited to become an RPRx Certified Advisor!\n\nSTART HERE — your personal invitation:\n${buildCertificationInviteUrl(token)}\n\nUse this link to create your certification account or sign in with ${email}. You'll go straight to the certification to get started. New advisor accounts include certification only, not the other RPRx app tools.\n\nThis invitation is valid for 30 days from creation and works only with your email address. If prompted, please confirm your email to continue.\n\nRETURNING LATER — bookmark this sign-in page after accepting your invitation:\n${PRODUCTION_ORIGIN}/certification/login\n\nThe bookmark is for returning to your lessons and certificate; it does not replace your personal invitation above.\n\nLooking forward to having you join us!`,
  };
}

export function normalizeInviteEmail(value: string) {
  return value.trim().toLowerCase();
}

export function isInviteEmail(value: string) {
  const email = normalizeInviteEmail(value);
  return email.length <= 320 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}

export type FormLinkListStatus = 'Revoked' | 'Expired' | 'Active';

export function formLinkListStatus(link: { revoked_at: string | null; expires_at: string | null }, now = new Date()): FormLinkListStatus {
  if (link.revoked_at) return 'Revoked';
  if (link.expires_at && new Date(link.expires_at).getTime() <= now.getTime()) return 'Expired';
  return 'Active';
}

export type InviteListStatus = 'Used' | 'Expired' | 'Waiting';

export function inviteListStatus(invite: { redeemed_at: string | null; expires_at: string }, now = new Date()): InviteListStatus {
  if (invite.redeemed_at) return 'Used';
  return new Date(invite.expires_at).getTime() <= now.getTime() ? 'Expired' : 'Waiting';
}
