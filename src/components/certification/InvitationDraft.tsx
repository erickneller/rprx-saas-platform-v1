import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { buildCertificationInviteUrl, certificationInviteEmail } from '@/lib/certification/invite';

export function InvitationDraft({ invite }: { invite: { email: string; token: string } }) {
  const link = buildCertificationInviteUrl(invite.token);
  const { subject, body } = certificationInviteEmail(invite.email, invite.token);
  const copy = async (value: string, message: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(message);
    } catch {
      toast.error('Could not copy. Select the text and copy it manually.');
    }
  };
  return (
    <section aria-label="Ready-to-send invitation" className="min-w-0 space-y-3 rounded-lg border bg-muted/30 p-4">
      <div role="status" className="space-y-1">
        <h3 className="font-semibold">Your invitation is ready</h3>
        <p className="break-all text-sm text-muted-foreground">To: {invite.email}</p>
      </div>
      <div className="space-y-1">
        <Label htmlFor="cert-generated-link">Invitation link</Label>
        <Input id="cert-generated-link" value={link} readOnly onFocus={(e) => e.target.select()} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="cert-email-subject">Email subject</Label>
        <Input id="cert-email-subject" value={subject} readOnly onFocus={(e) => e.target.select()} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="cert-email-message">Email message</Label>
        <Textarea id="cert-email-message" value={body} readOnly rows={12} onFocus={(e) => e.target.select()} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button className="bg-accent text-accent-foreground hover:bg-accent/90"
          onClick={() => copy(`Subject: ${subject}\n\n${body}`, 'Email copied — paste it into your email')}>
          <Copy className="mr-2 h-4 w-4" /> Copy email
        </Button>
        <Button variant="outline" onClick={() => copy(link, 'Invitation link copied')}>Copy link only</Button>
      </div>
      <p className="text-xs text-muted-foreground">Copy email includes the subject and message. Paste them into your email and send to the address above. Nothing is sent automatically.</p>
    </section>
  );
}