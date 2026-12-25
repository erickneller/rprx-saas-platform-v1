import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export function CertificationApprovalButton({ userId, name }: { userId: string; name: string }) {
  const qc = useQueryClient();
  const approvals = useQuery({
    queryKey: ['admin-certification-approvals'],
    retry: false,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await (supabase as any).from('certification_access').select('user_id');
      if (error) throw error;
      return (data ?? []).map((row: { user_id: string }) => row.user_id);
    },
  });
  const approved = approvals.data?.includes(userId) ?? false;
  const toggle = useMutation({
    mutationFn: async () => {
      const table = (supabase as any).from('certification_access');
      const { error } = approved
        ? await table.delete().eq('user_id', userId)
        : await table.insert({ user_id: userId });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-certification-approvals'] });
      qc.invalidateQueries({ queryKey: ['certification-access'] });
      toast.success(approved ? 'Certification approval revoked' : 'Certification access approved');
    },
    onError: () => toast.error('Could not update certification approval. Please try again.'),
  });
  return <Button size="sm" variant="outline" disabled={approvals.isLoading || !!approvals.error || toggle.isPending}
    title={approvals.error ? 'Certification setup must be completed first.' : undefined}
    aria-label={`${approved ? 'Revoke' : 'Approve'} certification for ${name}`}
    onClick={() => toggle.mutate()}>
    {approvals.error ? 'Setup needed' : approved ? 'Revoke approval' : 'Approve'}
  </Button>;
}