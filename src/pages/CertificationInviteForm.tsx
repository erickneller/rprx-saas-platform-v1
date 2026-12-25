import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { Loader2, LockKeyhole } from 'lucide-react';
import rprxLogo from '@/assets/rprx-logo.png';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { InvitationDraft } from '@/components/certification/InvitationDraft';
import { isInviteEmail, normalizeInviteEmail, readCertificationFormToken } from '@/lib/certification/invite';

export default function CertificationInviteForm() {
  const location = useLocation();
  const [token, setToken] = useState(() => readCertificationFormToken(window.location.hash));
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  // Keep the credential only in this page's memory, not browser storage/history.
  useEffect(() => {
    if (location.hash) setToken(readCertificationFormToken(location.hash));
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }, [location.hash]);
  const status = useQuery({
    queryKey: ['external-certification-form-status', token],
    enabled: !!token,
    retry: false,
    refetchInterval: 30_000,
    queryFn: async (): Promise<string> => {
      const { data, error } = await (supabase as any).rpc('certification_form_link_status', { p_token: token });
      if (error) throw error;
      return data;
    },
  });
  const create = useMutation({
    mutationFn: async (address: string): Promise<{ email: string; token: string }> => {
      const { data, error } = await (supabase as any).rpc('create_certification_invite_from_form', { p_token: token, p_email: address });
      if (error) throw error;
      return data;
    },
    onSuccess: () => { setEmail(''); setFormError(null); },
    onError: () => { setFormError('Could not create the invitation. This form link may have expired or been revoked. Ask an admin for a new link, or try again.'); status.refetch(); },
  });
  const available = !!token && status.data === 'valid' && !status.error;
  return (
    <main className="min-h-screen bg-background px-4 py-10">
      <Card className="mx-auto w-full max-w-2xl">
        <CardHeader>
          <img src={rprxLogo} alt="RPRx" className="mb-3 h-14 w-auto self-center" />
          <CardTitle className="text-2xl">Certification invitation form</CardTitle>
          <CardDescription>Enter a person's email to create their personal link and a ready-to-copy email. Nothing sends automatically.</CardDescription>
        </CardHeader>
        <CardContent className="min-w-0 space-y-5">
          {!token ? <p role="alert">A private form link is required. Open the complete link an admin gave you.</p>
            : status.isLoading ? <p role="status" className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Checking form access...</p>
            : status.error ? <div role="alert" className="space-y-3"><p>Form access is unavailable. An admin may need to run the external-form setup, or you can try again.</p><Button variant="outline" onClick={() => status.refetch()}>Try again</Button></div>
            : !available ? <p role="alert">{status.data === 'expired' ? 'This private form link has expired.' : 'This private form link is invalid or has been revoked.'} Ask an admin for a new link.</p>
            : <>
              <p className="flex items-start gap-2 rounded-md bg-muted p-3 text-sm text-muted-foreground"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0" /> Private form access. Keep your saved form link private; anyone holding it can create invitations until it expires or is revoked.</p>
              <form noValidate className="space-y-2" onSubmit={(e) => {
                e.preventDefault();
                if (!isInviteEmail(email)) { setFormError('Enter a valid email address.'); return; }
                setFormError(null); create.reset(); create.mutate(normalizeInviteEmail(email));
              }}>
                <Label htmlFor="external-cert-email">Person's email</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input id="external-cert-email" type="email" maxLength={320} value={email} onChange={(e) => setEmail(e.target.value)} className="min-w-0 flex-1" placeholder="name@example.com" />
                  <Button type="submit" disabled={create.isPending} className="bg-accent text-accent-foreground hover:bg-accent/90">
                    {create.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Create link
                  </Button>
                </div>
              </form>
              {create.data && <InvitationDraft invite={create.data} />}
              <p className="text-xs text-muted-foreground">Recipient links last 30 days and work only for the invited email. To return later, reopen your original saved private form link.</p>
            </>}
          {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
        </CardContent>
      </Card>
    </main>
  );
}