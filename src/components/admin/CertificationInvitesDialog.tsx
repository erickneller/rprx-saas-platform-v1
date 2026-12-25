import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Link2, Loader2, Mail, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { buildCertificationInviteUrl, inviteListStatus, isInviteEmail, normalizeInviteEmail } from '@/lib/certification/invite';
import { InvitationDraft } from '@/components/certification/InvitationDraft';
import { CertificationFormLinks } from './CertificationFormLinks';

interface InviteRow {
  id: string;
  token: string;
  email: string;
  created_at: string;
  expires_at: string;
  redeemed_at: string | null;
}

const KEY = ['admin-certification-invites'];

export function CertificationInvitesDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [generatedInvite, setGeneratedInvite] = useState<InviteRow | null>(null);

  const invites = useQuery({
    queryKey: KEY,
    enabled: open,
    retry: false,
    queryFn: async (): Promise<InviteRow[]> => {
      const { data, error } = await (supabase as any)
        .from('certification_invites')
        .select('id, token, email, created_at, expires_at, redeemed_at')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const copy = async (token: string) => {
    try {
      await navigator.clipboard.writeText(buildCertificationInviteUrl(token));
      toast.success('Invitation link copied');
    } catch {
      toast.error('Could not copy. Select the link and copy it manually.');
    }
  };

  const create = useMutation({
    mutationFn: async (address: string): Promise<InviteRow> => {
      const { data, error } = await (supabase as any)
        .from('certification_invites')
        .insert({ email: address })
        .select('id, token, email, created_at, expires_at, redeemed_at')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: async (row) => {
      setEmail('');
      setGeneratedInvite(row);
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError: () => toast.error('Could not create the link. Please try again.'),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from('certification_invites').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_, id) => {
      setGeneratedInvite((current) => current?.id === id ? null : current);
      queryClient.invalidateQueries({ queryKey: KEY });
      toast.success('Invitation link removed');
    },
    onError: () => toast.error('Could not remove the link. Please try again.'),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isInviteEmail(email)) {
      setFormError('Enter a valid email address.');
      return;
    }
    setFormError(null);
    create.mutate(normalizeInviteEmail(email));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"><Link2 className="mr-2 h-4 w-4" /> Certification invite links</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-2xl grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Certification invite links</DialogTitle>
          <DialogDescription>
            Create a link for one person. They create a free account (or sign in) with that email and go straight to the
            certification. Each link works for 30 days and only for the email you enter.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} noValidate className="space-y-2">
          <Label htmlFor="cert-invite-email">Person's email</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="cert-invite-email"
              type="email"
              maxLength={320}
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-w-0 flex-1"
            />
            <Button type="submit" disabled={create.isPending || !!invites.error} className="bg-accent text-accent-foreground hover:bg-accent/90">
              {create.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create link
            </Button>
          </div>
          {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
        </form>

        {generatedInvite && <InvitationDraft invite={generatedInvite} />}

        <CertificationFormLinks />

        {invites.isLoading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : invites.error ? (
          <p className="rounded-md border p-4 text-sm text-muted-foreground">
            Invitation links are not set up yet. Run the certification setup file first.
          </p>
        ) : invites.data?.length ? (
          <ul className="space-y-2">
            {invites.data.map((invite) => {
              const state = inviteListStatus(invite);
              return (
                <li key={invite.id} className="flex flex-wrap items-center gap-2 rounded-md border p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{invite.email}</p>
                    <p className="truncate text-xs text-muted-foreground">{buildCertificationInviteUrl(invite.token)}</p>
                  </div>
                  <Badge variant={state === 'Waiting' ? 'secondary' : 'outline'}>{state}</Badge>
                  <Button size="sm" variant="outline" disabled={state !== 'Waiting'} onClick={() => setGeneratedInvite(invite)}
                    aria-label={`Show email for ${invite.email}`}>
                    <Mail className="mr-2 h-4 w-4" /> Email draft
                  </Button>
                  <Button size="sm" variant="outline" disabled={state !== 'Waiting'} onClick={() => copy(invite.token)}
                    aria-label={`Copy link for ${invite.email}`}>
                    <Copy className="mr-2 h-4 w-4" /> Copy
                  </Button>
                  <Button size="icon" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate(invite.id)}
                    aria-label={`Remove link for ${invite.email}`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No invitation links yet.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
