import { describe, expect, it } from 'vitest';
import { buildCertificationStatusRows } from './adminStatus';

const TODAY = new Date('2026-12-28T12:00:00Z');

describe('buildCertificationStatusRows', () => {
  it('classifies invited, expired invite, approved, in progress, failed, certified, expiring soon, and expired', () => {
    const rows = buildCertificationStatusRows({
      today: TODAY,
      users: [
        { id: 'u-approved', email: 'approved@example.com', full_name: 'Alice Approved' },
        { id: 'u-progress', email: 'progress@example.com', full_name: 'Bob Progress' },
        { id: 'u-failed', email: 'failed@example.com', full_name: 'Cara Failed' },
        { id: 'u-certified', email: 'cert@example.com', full_name: 'Dan Certified' },
        { id: 'u-expiring', email: 'soon@example.com', full_name: 'Eve Expiring' },
        { id: 'u-expired', email: 'old@example.com', full_name: 'Frank Expired' },
      ],
      approvals: [
        { user_id: 'u-approved', approved_at: '2026-12-20T10:00:00Z' },
        { user_id: 'u-progress', approved_at: '2026-12-21T10:00:00Z' },
        { user_id: 'u-failed', approved_at: '2026-12-22T10:00:00Z' },
        { user_id: 'u-certified', approved_at: '2026-12-01T10:00:00Z' },
        { user_id: 'u-expiring', approved_at: '2026-01-10T10:00:00Z' },
        { user_id: 'u-expired', approved_at: '2025-11-01T10:00:00Z' },
      ],
      progress: [
        { user_id: 'u-progress', advisor_role: 'financial_advisor', modules_completed: [1, 2], created_at: '2026-12-21T11:00:00Z', updated_at: '2026-12-25T11:00:00Z' },
        { user_id: 'u-failed', advisor_role: 'both', modules_completed: [1, 2, 3], created_at: '2026-12-22T11:00:00Z', updated_at: '2026-12-23T11:00:00Z' },
        { user_id: 'u-certified', advisor_role: 'life_insurance_agent', modules_completed: [1, 2, 3, 4], created_at: '2026-12-01T11:00:00Z', updated_at: '2026-12-26T11:00:00Z' },
      ],
      attempts: [
        { user_id: 'u-failed', score: 5, passed: false, created_at: '2026-12-23T12:00:00Z' },
        { user_id: 'u-failed', score: 7, passed: false, created_at: '2026-12-24T12:00:00Z' },
        { user_id: 'u-certified', score: 7, passed: false, created_at: '2026-12-25T12:00:00Z' },
        { user_id: 'u-certified', score: 9, passed: true, created_at: '2026-12-26T12:00:00Z' },
      ],
      certificates: [
        { user_id: 'u-certified', certificate_id: 'RPRX-2026-0001', full_name: 'Dan Certified', role: 'Life Insurance Agent', issue_date: '2026-12-26', expiration_date: '2027-12-26', created_at: '2026-12-26T12:00:01Z' },
        { user_id: 'u-expiring', certificate_id: 'RPRX-2026-0002', full_name: 'Eve Expiring', role: 'Financial Advisor', issue_date: '2026-01-15', expiration_date: '2027-01-15', created_at: '2026-01-15T12:00:00Z' },
        { user_id: 'u-expired', certificate_id: 'RPRX-2025-0003', full_name: 'Frank Expired', role: 'Financial Advisor', issue_date: '2025-11-15', expiration_date: '2026-11-15', created_at: '2025-11-15T12:00:00Z' },
      ],
      invites: [
        { id: 'inv-1', email: 'waiting@example.com', created_at: '2026-12-27T10:00:00Z', expires_at: '2027-01-26T10:00:00Z', redeemed_by: null, redeemed_at: null },
        { id: 'inv-2', email: 'lapsed@example.com', created_at: '2026-11-01T10:00:00Z', expires_at: '2026-12-01T10:00:00Z', redeemed_by: null, redeemed_at: null },
      ],
    });

    const byEmail = new Map(rows.map((r) => [r.email, r]));
    expect(byEmail.get('waiting@example.com')?.stage).toBe('invited');
    expect(byEmail.get('lapsed@example.com')?.stage).toBe('invite_expired');
    expect(byEmail.get('approved@example.com')?.stage).toBe('approved');
    expect(byEmail.get('progress@example.com')?.stage).toBe('in_progress');
    expect(byEmail.get('progress@example.com')?.modulesCompleted).toEqual([1, 2]);
    expect(byEmail.get('failed@example.com')?.stage).toBe('failed');
    expect(byEmail.get('failed@example.com')?.attemptCount).toBe(2);
    expect(byEmail.get('failed@example.com')?.bestScore).toBe(7);
    expect(byEmail.get('cert@example.com')?.stage).toBe('certified');
    expect(byEmail.get('cert@example.com')?.bestScore).toBe(9);
    expect(byEmail.get('cert@example.com')?.certificateId).toBe('RPRX-2026-0001');
    expect(byEmail.get('soon@example.com')?.stage).toBe('expiring_soon');
    expect(byEmail.get('old@example.com')?.stage).toBe('expired');
    // Sorted by most recent activity first
    expect(rows[0]?.email).toBe('waiting@example.com');
  });

  it('does not duplicate an email that already has an account row, and prefers a waiting invite over an expired one', () => {
    const rows = buildCertificationStatusRows({
      today: TODAY,
      users: [{ id: 'u-1', email: 'already@example.com', full_name: 'Already Here' }],
      approvals: [{ user_id: 'u-1', approved_at: '2026-12-20T00:00:00Z' }],
      progress: [],
      attempts: [],
      certificates: [],
      invites: [
        { id: 'i-dup', email: 'already@example.com', created_at: '2026-12-25T00:00:00Z', expires_at: '2027-01-25T00:00:00Z', redeemed_by: null, redeemed_at: null },
        { id: 'i-old', email: 'retry@example.com', created_at: '2026-11-01T00:00:00Z', expires_at: '2026-12-01T00:00:00Z', redeemed_by: null, redeemed_at: null },
        { id: 'i-new', email: 'retry@example.com', created_at: '2026-12-26T00:00:00Z', expires_at: '2027-01-25T00:00:00Z', redeemed_by: null, redeemed_at: null },
      ],
    });

    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.email === 'already@example.com')?.stage).toBe('approved');
    expect(rows.find((r) => r.email === 'retry@example.com')?.stage).toBe('invited');
  });
});