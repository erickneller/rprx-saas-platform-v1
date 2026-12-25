import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useCertificationAccess } from '@/hooks/useCertificationAccess';
import type { AdvisorRole } from '@/lib/certification/modules';
import type { CertificateRecord } from '@/lib/certification/pdf';

export interface CertificationProgress {
  advisor_role: AdvisorRole | null;
  modules_completed: number[];
}

export interface AssessmentResult {
  score: number;
  passed: boolean;
  certificate: CertificateRecord | null;
}

const EMPTY: CertificationProgress = { advisor_role: null, modules_completed: [] };

// These tables are newer than the generated database types.
const db = supabase as any;

export function useCertification() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;
  const { approved } = useCertificationAccess();

  const progressQuery = useQuery({
    queryKey: ['certification-progress', userId],
    enabled: !!userId && approved,
    queryFn: async (): Promise<CertificationProgress> => {
      const { data, error } = await db
        .from('certification_progress')
        .select('advisor_role, modules_completed')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      return data ? { advisor_role: data.advisor_role, modules_completed: data.modules_completed ?? [] } : EMPTY;
    },
  });

  const certificateQuery = useQuery({
    queryKey: ['advisor-certificate', userId],
    enabled: !!userId && approved,
    queryFn: async (): Promise<CertificateRecord | null> => {
      const { data, error } = await db
        .from('advisor_certificates')
        .select('certificate_id, full_name, role, issue_date, expiration_date')
        .eq('user_id', userId)
        .order('expiration_date', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
  });

  const saveProgress = useMutation({
    mutationFn: async (patch: Partial<CertificationProgress>) => {
      if (!userId) throw new Error('Not signed in');
      if (!approved) throw new Error('Certification approval required');
      const { error } = await db
        .from('certification_progress')
        .upsert({ user_id: userId, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certification-progress', userId] }),
  });

  const completeModule = (moduleNumber: number) => {
    const done = progressQuery.data?.modules_completed ?? [];
    const next = Array.from(new Set([...done, moduleNumber])).sort((a, b) => a - b);
    return saveProgress.mutateAsync({ modules_completed: next });
  };

  const setAdvisorRole = (role: AdvisorRole) => saveProgress.mutateAsync({ advisor_role: role });

  const submitAssessment = useMutation({
    mutationFn: async (answers: Record<number, string>): Promise<AssessmentResult> => {
      if (!approved) throw new Error('Certification approval required');
      const { data, error } = await db.rpc('submit_certification_assessment', { p_answers: answers });
      if (error) throw error;
      return data as AssessmentResult;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['certification-progress', userId] });
      queryClient.invalidateQueries({ queryKey: ['advisor-certificate', userId] });
    },
  });

  return {
    progress: progressQuery.data ?? EMPTY,
    certificate: certificateQuery.data ?? null,
    isLoading: progressQuery.isLoading || certificateQuery.isLoading,
    error: (progressQuery.error || certificateQuery.error) as Error | null,
    completeModule,
    setAdvisorRole,
    isSaving: saveProgress.isPending,
    submitAssessment,
  };
}
