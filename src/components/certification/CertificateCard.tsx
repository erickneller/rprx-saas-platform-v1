import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Calendar, Download, Hash, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import rprxLogo from '@/assets/rprx-logo.png';
import { certificateStatus } from '@/lib/certification/modules';
import { downloadCertificatePdf, type CertificateRecord } from '@/lib/certification/pdf';

const statusBadge = {
  active: { label: 'Active', className: 'bg-success text-success-foreground' },
  expiring_soon: { label: 'Expiring Soon', className: 'bg-warning text-warning-foreground' },
  expired: { label: 'Expired', className: 'bg-destructive text-destructive-foreground' },
} as const;

export function CertificateCard({ certificate }: { certificate: CertificateRecord }) {
  const [downloading, setDownloading] = useState(false);
  const status = certificateStatus(certificate.expiration_date);
  const badge = statusBadge[status];

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadCertificatePdf(certificate);
    } catch {
      toast.error('We could not create the PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-accent/10" />
        <div className="absolute -bottom-4 -left-4 h-24 w-24 rounded-full bg-warning/10" />
        <div className={cn('absolute right-4 top-4 rounded-full px-3 py-1 text-xs font-medium', badge.className)}>
          {badge.label}
        </div>

        <div className="relative text-center">
          <div className="mb-6 flex justify-center">
            <img src={rprxLogo} alt="RPRx logo" className="h-20 w-20 object-contain" />
          </div>
          <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Certificate of Completion</p>
          <h2 className="mt-2 text-2xl font-bold text-accent">RPRx Certified Advisor</h2>

          <div className="my-8">
            <p className="text-sm text-muted-foreground">This certifies that</p>
            <p className="mt-2 break-words text-2xl font-semibold text-foreground">{certificate.full_name}</p>
            <p className="mt-1 text-sm text-muted-foreground">{certificate.role}</p>
          </div>

          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            Has successfully completed the RPRx Certified Advisor certification program and demonstrated proficiency in
            the Four Horsemen Framework.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Issued:</span>
              <span className="font-medium">{format(parseISO(certificate.issue_date), 'MMM d, yyyy')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Expires:</span>
              <span className={cn('font-medium', status === 'expired' && 'text-destructive', status === 'expiring_soon' && 'text-warning')}>
                {format(parseISO(certificate.expiration_date), 'MMM d, yyyy')}
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Hash className="h-3 w-3" />
            <span>{certificate.certificate_id}</span>
          </div>
        </div>
      </Card>

      <Button onClick={handleDownload} disabled={downloading} className="w-full gap-2 bg-accent text-accent-foreground hover:bg-accent/90">
        {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        Download Certificate (PDF)
      </Button>

      <p className="text-center text-xs text-muted-foreground">
        This certification confirms understanding of the RPRx framework and client conversation approach. It does not
        grant authority to provide tax or legal advice. All strategies must be reviewed with licensed professionals.
      </p>
    </div>
  );
}
