import {
  ASSESSMENT_MODULE,
  advisorRoleLabels,
  certificateStatus,
  type AdvisorRole,
} from '@/lib/certification/modules';

export type CertificationStage =
  | 'invited'
  | 'invite_expired'
  | 'approved'
  | 'in_progress'
  | 'failed'
  | 'certified'
  | 'expiring_soon'
  | 'expired';

export const STAGE_LABELS: Record<CertificationStage, string> = {
  invited: 'Invited',
  invite_expired: 'Invite Expired',
  approved: 'Approved',
  in_progress: 'In Progress',
  failed: 'Failed',
  certified: 'Certified',
  expiring_soon: 'Expiring Soon',
  expired: 'Expired',
};

export interface AdminUserBrief {
  id: string;
  email: string;
  full_name: string | null;
}

export interface AccessRow {
  user_id: string;
  approved_at: string;
}

export interface ProgressRow {
  user_id: string;
  advisor_role: AdvisorRole | null;
  modules_completed: number[] | null;
  created_at: string;
  updated_at: string;
}

export interface AttemptRow {
  user_id: string;
  score: number;
  passed: boolean;
  created_at: string;
}

export interface CertificateRow {
  user_id: string;
  certificate_id: string;
  full_name: string;
  role: string;
  issue_date: string;
  expiration_date: string;
  created_at: string;
}

export interface InviteRow {
  id: string;
  email: string;
  created_at: string;
  expires_at: string;
  redeemed_by: string | null;
  redeemed_at: string | null;
}

export interface CertificationStatusRow {
  key: string;
  userId: string | null;
  email: string;
  fullName: string | null;
  advisorRole: string | null;
  approved: boolean;
  stage: CertificationStage;
  modulesCompleted: number[];
  attemptCount: number;
  bestScore: number | null;
  latestScore: number | null;
  certificateId: string | null;
  issueDate: string | null;
  expirationDate: string | null;
  lastActivityAt: string | null;
}

export interface CertificationStatusInput {
  users: AdminUserBrief[];
  approvals: AccessRow[];
  progress: ProgressRow[];
  attempts: AttemptRow[];
  certificates: CertificateRow[];
  invites: InviteRow[];
  today?: Date;
}

function maxIso(dates: Array<string | null | undefined>): string | null {
  let best: string | null = null;
  let bestTime = -Infinity;
  for (const d of dates) {
    if (!d) continue;
    const t = new Date(d).getTime();
    if (!Number.isNaN(t) && t > bestTime) {
      bestTime = t;
      best = d;
    }
  }
  return best;
}

function pickLatestCertificate(certs: CertificateRow[]): CertificateRow | null {
  if (certs.length === 0) return null;
  return [...certs].sort((a, b) => {
    const expDiff = b.expiration_date.localeCompare(a.expiration_date);
    if (expDiff !== 0) return expDiff;
    return b.created_at.localeCompare(a.created_at);
  })[0] ?? null;
}

export function buildCertificationStatusRows(input: CertificationStatusInput): CertificationStatusRow[] {
  const today = input.today ?? new Date();
  const userById = new Map(input.users.map((u) => [u.id, u]));
  const approvalByUser = new Map(input.approvals.map((a) => [a.user_id, a]));
  const progressByUser = new Map(input.progress.map((p) => [p.user_id, p]));

  const attemptsByUser = new Map<string, AttemptRow[]>();
  for (const attempt of input.attempts) {
    const list = attemptsByUser.get(attempt.user_id) ?? [];
    list.push(attempt);
    attemptsByUser.set(attempt.user_id, list);
  }

  const certsByUser = new Map<string, CertificateRow[]>();
  for (const cert of input.certificates) {
    const list = certsByUser.get(cert.user_id) ?? [];
    list.push(cert);
    certsByUser.set(cert.user_id, list);
  }

  const userIds = new Set<string>([
    ...approvalByUser.keys(),
    ...progressByUser.keys(),
    ...attemptsByUser.keys(),
    ...certsByUser.keys(),
  ]);

  const rows: CertificationStatusRow[] = [];
  const representedEmails = new Set<string>();

  for (const userId of userIds) {
    const user = userById.get(userId);
    const approval = approvalByUser.get(userId);
    const prog = progressByUser.get(userId);
    const userAttempts = [...(attemptsByUser.get(userId) ?? [])].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
    const latestCert = pickLatestCertificate(certsByUser.get(userId) ?? []);

    const completed = Array.from(new Set(prog?.modules_completed ?? []))
      .filter((n) => n >= 1 && n <= ASSESSMENT_MODULE)
      .sort((a, b) => a - b);

    let stage: CertificationStage;
    if (latestCert) {
      const cs = certificateStatus(latestCert.expiration_date, today);
      stage = cs === 'active' ? 'certified' : cs === 'expiring_soon' ? 'expiring_soon' : 'expired';
    } else if (userAttempts.length > 0 && !userAttempts.some((a) => a.passed)) {
      stage = 'failed';
    } else if (completed.length > 0) {
      stage = 'in_progress';
    } else {
      stage = 'approved';
    }

    const email = user?.email ?? '';
    if (email) representedEmails.add(email.trim().toLowerCase());

    const bestScore =
      userAttempts.length > 0 ? Math.max(...userAttempts.map((a) => a.score)) : null;
    const latestAttempt = userAttempts[0];
    const advisorRole = prog?.advisor_role
      ? advisorRoleLabels[prog.advisor_role]
      : latestCert?.role ?? null;

    rows.push({
      key: `user:${userId}`,
      userId,
      email: email || '(unknown email)',
      fullName: user?.full_name || latestCert?.full_name || null,
      advisorRole,
      approved: !!approval,
      stage,
      modulesCompleted: completed,
      attemptCount: userAttempts.length,
      bestScore,
      latestScore: latestAttempt ? latestAttempt.score : null,
      certificateId: latestCert?.certificate_id ?? null,
      issueDate: latestCert?.issue_date ?? null,
      expirationDate: latestCert?.expiration_date ?? null,
      lastActivityAt: maxIso([
        latestCert?.created_at,
        latestAttempt?.created_at,
        prog?.updated_at,
        approval?.approved_at,
      ]),
    });
  }

  // Collapse unredeemed invites by normalized email for people not already represented
  const pendingByEmail = new Map<string, InviteRow>();
  for (const invite of input.invites) {
    if (invite.redeemed_at) continue;
    const norm = invite.email.trim().toLowerCase();
    if (representedEmails.has(norm)) continue;

    const existing = pendingByEmail.get(norm);
    if (!existing) {
      pendingByEmail.set(norm, invite);
      continue;
    }
    const invWaiting = new Date(invite.expires_at).getTime() > today.getTime();
    const exWaiting = new Date(existing.expires_at).getTime() > today.getTime();
    if (invWaiting && !exWaiting) {
      pendingByEmail.set(norm, invite);
    } else if (invWaiting === exWaiting && invite.created_at > existing.created_at) {
      pendingByEmail.set(norm, invite);
    }
  }

  for (const [norm, invite] of pendingByEmail) {
    const waiting = new Date(invite.expires_at).getTime() > today.getTime();
    rows.push({
      key: `invite:${invite.id}`,
      userId: null,
      email: norm,
      fullName: null,
      advisorRole: null,
      approved: false,
      stage: waiting ? 'invited' : 'invite_expired',
      modulesCompleted: [],
      attemptCount: 0,
      bestScore: null,
      latestScore: null,
      certificateId: null,
      issueDate: null,
      expirationDate: null,
      lastActivityAt: invite.created_at,
    });
  }

  rows.sort((a, b) => {
    const ta = a.lastActivityAt ? new Date(a.lastActivityAt).getTime() : 0;
    const tb = b.lastActivityAt ? new Date(b.lastActivityAt).getTime() : 0;
    return tb - ta;
  });

  return rows;
}