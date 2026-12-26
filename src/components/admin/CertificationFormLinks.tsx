import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { buildCertificationFormUrl, formLinkListStatus } from '@/lib/certification/invite';

interface FormLink { id: string; created_at: string; expires_at: string | null; revoked_at: string | null }
const KEY = ['admin-certification-form-links'];

export function CertificationFormLinks() {
  const client = useQueryClient();
  const [generated, setGenerated] = useState<{ id: string; token: string; expires_at: string | null } | null>(null);
  const [neverExpires, setNeverExpires] = useState(false);
  const links = useQuery({
    queryKey: KEY, retry: false,
    queryFn: async (): Promise<FormLink[]> => {
      const { data, error } = await (supabase as any).from('certification_form_links')
        .select('id, created_at, expires_at, revoked_at').order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const create = useMutation({
    mutationFn: async (neverExpires: boolean) => {
      const { data, error } = await (supabase as any).rpc('create_certification_form_link', { p_never_expires: neverExpires });
      if (error) throw error;
      return data as { id: string; token: string; expires_at: string | null };
    },
    onSuccess: (data) => { setGenerated(data); client.invalidateQueries({ queryKey: KEY }); },
    onError: () => toast.error('Could not create private form access. Please try again.'),
  });
  const revoke = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).rpc('revoke_certification_form_link', { p_id: id });
      if (error) throw error;
    },
    onSuccess: (_, id) => {
      setGenerated((current) => current?.id === id ? null : current);
      client.invalidateQueries({ queryKey: KEY });
      toast.success('Private form access revoked');
    },
    onError: () => toast.error('Could not revoke form access. Please try again.'),
  });
  return (
    <section aria-label="Outside-the-app form access" className="min-w-0 space-y-3 rounded-lg border p-4">
      <h3 className="font-semibold">Outside-the-app form access</h3>
      <p className="text-sm text-muted-foreground">Create a private link to open this invitation form without signing in. It lasts 7 days unless you choose Never expires. Anyone holding it can create invitations, so keep it private.</p>
      <div className="flex items-start gap-2">
        <Checkbox id="certification-form-never-expires" checked={neverExpires} onCheckedChange={(checked) => setNeverExpires(checked === true)} />
        <div className="space-y-1">
          <Label htmlFor="certification-form-never-expires" className="text-sm font-medium">Never expires</Label>
          <p className="text-xs text-muted-foreground">Keep this link active until you revoke it. Only use this for a link you can keep private.</p>
        </div>
      </div>
      <Button variant="outline" disabled={create.isPending || !links.isSuccess} onClick={() => create.mutate(neverExpires)}>
        {create.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Create private form link
      </Button>
      {generated && <div className="space-y-2">
        <Label htmlFor="private-certification-form-link">Private form link</Label>
        <Input id="private-certification-form-link" readOnly value={buildCertificationFormUrl(generated.token)} onFocus={(e) => e.target.select()} />
        <Button className="bg-accent text-accent-foreground hover:bg-accent/90" onClick={async () => {
          try { await navigator.clipboard.writeText(buildCertificationFormUrl(generated.token)); toast.success('Private form link copied'); }
          catch { toast.error('Could not copy. Select the private link and copy it manually.'); }
        }}><Copy className="mr-2 h-4 w-4" />Copy private form link</Button>
        <p className="text-xs text-muted-foreground">Save this full link now; it is shown only when created. {generated.expires_at ? `Expires ${new Date(generated.expires_at).toLocaleString()}.` : 'Never expires; revoke it to disable access.'}</p>
      </div>}
      {links.isLoading ? <p className="text-sm text-muted-foreground">Loading private form access...</p>
        : links.error ? <p role="alert" className="text-sm text-muted-foreground">Run the external-form setup file to enable private form links.</p>
        : links.data?.length ? <ul className="space-y-2">{links.data.map((link) => {
          const state = formLinkListStatus(link);
          return <li key={link.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 p-2 text-sm">
            <div><p>Created {new Date(link.created_at).toLocaleString()} — {state}</p><p className="text-xs text-muted-foreground">{link.expires_at ? `Expires ${new Date(link.expires_at).toLocaleString()}` : 'Never expires — revoke to disable'}</p></div>
            {state === 'Active' && <Button size="sm" variant="outline" disabled={revoke.isPending} onClick={() => revoke.mutate(link.id)} aria-label={`Revoke form access ${link.id}`}>Revoke form access</Button>}
          </li>;
        })}</ul> : <p className="text-sm text-muted-foreground">No private form links yet.</p>}
      <p className="text-xs text-muted-foreground">Revoking this link stops new invitations from the form. Invitations already created remain valid; remove them individually below if needed.</p>
    </section>
  );
}