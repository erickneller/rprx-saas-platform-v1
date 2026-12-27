import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export function useMemberAccess() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['member-access', user?.id], enabled: !!user, retry: false, refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('has_member_access');
      if (error) throw error;
      if (typeof data !== 'boolean') throw new Error('Account access unavailable');
      return data;
    },
  });
  return { ...query, hasMemberAccess: !!user && query.data === true };
}
