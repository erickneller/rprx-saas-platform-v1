import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, Loader2, RefreshCw, Search } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { ASSESSMENT_MODULE } from '@/lib/certification/modules';
import {
  STAGE_LABELS,
  buildCertificationStatusRows,
  type CertificationStage,
  type CertificationStatusRow,
} from '@/lib/certification/adminStatus';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const db = supabase as any;

function stageBadgeVariant(stage: CertificationStage): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (stage === 'certified') return 'default';
  if (stage === 'failed' || stage === 'expired' || stage === 'invite_expired') return 'destructive';
  if (stage === 'in_progress' || stage === 'expiring_soon') return 'secondary';
  return 'outline';
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = iso.length === 10 ? new Date(`${iso}T00:00:00`) : new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function CertificationStatusTab() {
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | CertificationStage>('all');

  const query = useQuery({
    queryKey: ['admin-certification-status'],
    queryFn: async (): Promise<CertificationStatusRow[]> => {
      const [usersRes, approvalsRes, progressRes, attemptsRes, certsRes, invitesRes] = await Promise.all([
        supabase.rpc('admin_list_users'),
        db.from('certification_access').select('user_id, approved_at'),
        db.from('certification_progress').select('user_id, advisor_role, modules_completed, created_at, updated_at'),
        db.from('certification_attempts').select('user_id, score, passed, created_at'),
        db.from('advisor_certificates').select('user_id, certificate_id, full_name, role, issue_date, expiration_date, created_at'),
        db.from('certification_invites').select('id, email, created_at, expires_at, redeemed_by, redeemed_at'),
      ]);

      for (const res of [usersRes, approvalsRes, progressRes, attemptsRes, certsRes, invitesRes]) {
        if (res.error) throw res.error;
      }

      return buildCertificationStatusRows({
        users: usersRes.data ?? [],
        approvals: approvalsRes.data ?? [],
        progress: progressRes.data ?? [],
        attempts: attemptsRes.data ?? [],
        certificates: certsRes.data ?? [],
        invites: invitesRes.data ?? [],
      });
    },
  });

  const rows = query.data ?? [];

  const counts = useMemo(() => {
    const c = { total: rows.length, invited: 0, inProgress: 0, certified: 0, attention: 0 };
    for (const r of rows) {
      if (r.stage === 'invited' || r.stage === 'invite_expired') c.invited++;
      else if (r.stage === 'approved' || r.stage === 'in_progress' || r.stage === 'failed') c.inProgress++;
      else if (r.stage === 'certified') c.certified++;
      else c.attention++;
    }
    return c;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (stageFilter !== 'all' && r.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        r.email.toLowerCase().includes(q) ||
        (r.fullName ?? '').toLowerCase().includes(q) ||
        (r.certificateId ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, search, stageFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <span className="text-muted-foreground">Total: <strong className="text-foreground">{counts.total}</strong></span>
        <span className="text-muted-foreground">Invited: <strong className="text-foreground">{counts.invited}</strong></span>
        <span className="text-muted-foreground">In Progress: <strong className="text-foreground">{counts.inProgress}</strong></span>
        <span className="text-muted-foreground">Certified: <strong className="text-foreground">{counts.certified}</strong></span>
        <span className="text-muted-foreground">Expiring / Expired: <strong className="text-foreground">{counts.attention}</strong></span>
        <div className="flex-1" />
        <Button size="sm" variant="outline" onClick={() => query.refetch()} disabled={query.isFetching}>
          <RefreshCw className={`mr-2 h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1 min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or certificate ID..."
            className="pl-9"
          />
        </div>
        <Select value={stageFilter} onValueChange={(v) => setStageFilter(v as 'all' | CertificationStage)}>
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {(Object.keys(STAGE_LABELS) as CertificationStage[]).map((stage) => (
              <SelectItem key={stage} value={stage}>{STAGE_LABELS[stage]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {query.isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : query.error ? (
        <p className="rounded-md border p-4 text-sm text-destructive">
          Could not load certification status. Make sure the certification setup has been applied.
        </p>
      ) : (
        <div className="rounded-lg border overflow-x-auto">
          <Table className="min-w-[820px]">
            <TableHeader>
              <TableRow>
                <TableHead>Advisor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Modules</TableHead>
                <TableHead>Assessment</TableHead>
                <TableHead>Certificate</TableHead>
                <TableHead>Last Activity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((row) => (
                <TableRow key={row.key}>
                  <TableCell>
                    <div className="font-medium">{row.fullName || row.email}</div>
                    {row.fullName && <div className="text-xs text-muted-foreground">{row.email}</div>}
                    {row.advisorRole && <div className="text-xs text-muted-foreground">{row.advisorRole}</div>}
                    {row.userId && !row.approved && (
                      <div className="text-xs text-destructive">Access revoked</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={stageBadgeVariant(row.stage)}>{STAGE_LABELS[row.stage]}</Badge>
                  </TableCell>
                  <TableCell className="text-sm">
                    {row.userId ? `${row.modulesCompleted.length} / ${ASSESSMENT_MODULE}` : '—'}
                  </TableCell>
                  <TableCell className="text-sm">
                    {row.attemptCount > 0
                      ? `${row.attemptCount} ${row.attemptCount === 1 ? 'attempt' : 'attempts'} · best ${row.bestScore}/10`
                      : '—'}
                  </TableCell>
                  <TableCell className="text-sm">
                    {row.certificateId ? (
                      <div>
                        <div className="font-mono text-xs">{row.certificateId}</div>
                        <div className="text-xs text-muted-foreground">
                          Expires {formatDate(row.expirationDate)}
                        </div>
                      </div>
                    ) : '—'}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(row.lastActivityAt)}
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    <Award className="mx-auto mb-2 h-6 w-6 opacity-40" />
                    {rows.length === 0
                      ? 'No invited or approved advisors yet.'
                      : 'No advisors match the current filter.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}