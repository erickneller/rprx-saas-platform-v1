import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useProfile } from '@/hooks/useProfile';
import { CertificationLayout } from '@/components/certification/CertificationLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function CertificationProfile() {
  const { profile, updateProfile } = useProfile();
  const [name, setName] = useState<string | null>(null);
  return <CertificationLayout title="Certificate name">
    <form className="mx-auto max-w-md space-y-4 p-6" onSubmit={async (event) => {
      event.preventDefault();
      const full_name = (name ?? profile?.full_name ?? '').trim();
      if (full_name.length < 2) return toast.error('Please enter your full name.');
      try { await updateProfile.mutateAsync({ full_name }); toast.success('Your certificate name is saved.'); }
      catch { toast.error('We could not save your name. Please try again.'); }
    }}>
      <h1 className="text-xl font-semibold">Your certificate name</h1>
      <p className="text-sm text-muted-foreground">Enter your full name as you want it printed on your certificate.</p>
      <Label htmlFor="certificate-name">Full name</Label>
      <Input id="certificate-name" value={name ?? profile?.full_name ?? ''} maxLength={200} onChange={e => setName(e.target.value)} required />
      <Button disabled={updateProfile.isPending}>Save name</Button>
      <Button asChild variant="outline"><Link to="/certification">Back to certification</Link></Button>
    </form>
  </CertificationLayout>;
}
