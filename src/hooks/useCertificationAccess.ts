import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export function useCertificationAccess() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['certification-access', user?.id],
    enabled: !!user,
    retry: false,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('has_certification_access');
      if (error) throw error;
      return data === true;
    },
  });
  return { approved: !!user && !query.error && query.data === true, isLoading: query.isLoading, error: query.error };
}