import { Link } from 'react-router-dom';
import { Award, Download, Play, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { CertificationLayout } from '@/components/certification/CertificationLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CertificateCard } from '@/components/certification/CertificateCard';
import { ModuleCard } from '@/components/certification/ModuleCard';
import { StepProgress } from '@/components/certification/StepProgress';
import { useCertification } from '@/hooks/useCertification';
import { useProfile } from '@/hooks/useProfile';
import { cn } from '@/lib/utils';
import {
  advisorRoleLabels,
  certificateStatus,
  certificationModules,
  isModuleUnlocked,
  nextModule,
  type AdvisorRole,
} from '@/lib/certification/modules';
import { downloadDiscoveryOnePager } from '@/lib/certification/pdf';

const blueButton = 'bg-accent text-accent-foreground hover:bg-accent/90';

export default function Certification() {
  const { profile, isLoading: profileLoading } = useProfile();
  const { progress, certificate, isLoading, error, setAdvisorRole, isSaving } = useCertification();

  const completed = progress.modules_completed;
  const upNext = nextModule(completed);
  const status = certificate ? certificateStatus(certificate.expiration_date) : null;
  const isCertified = status === 'active' || status === 'expiring_soon';
  const needsName = !profileLoading && !profile?.full_name?.trim();
  const firstName = profile?.full_name?.trim().split(/\s+/)[0];

  const chooseRole = async (role: AdvisorRole) => {
    try {
      await setAdvisorRole(role);
    } catch {
      toast.error('We could not save your role. Please try again.');
    }
  };

  return (
    <CertificationLayout title="Advisor Certification">
      <div className="mx-auto max-w-4xl space-y-8 p-4 md:p-6">
        <div>
          <div className="flex items-center gap-3">
            <Award className="h-6 w-6 text-accent" />
            <h1 className="text-2xl font-bold">RPRx Certified Advisor</h1>
          </div>
          <p className="mt-2 text-muted-foreground">
            {isCertified
              ? `Your certification is active${firstName ? `, ${firstName}` : ''}.`
              : status === 'expired'
              ? 'Your certification has expired. Retake the assessment to renew it for another 12 months.'
              : 'Complete the modules below to earn your RPRx Certified Advisor certification.'}
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-24 rounded-lg" />
            <div className="grid gap-4 sm:grid-cols-2">
              {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-36 rounded-lg" />)}
            </div>
          </div>
        ) : error ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="font-medium">The certification isn't available right now.</p>
              <p className="mt-1 text-sm text-muted-foreground">Please try again in a little while.</p>
            </CardContent>
          </Card>
        ) : (
          <>
            {needsName && (
              <Card className="border-warning/40 bg-warning/5">
                <CardHeader>
                  <CardTitle className="text-base">Add your name first</CardTitle>
                  <CardDescription>Your full name is printed on your certificate, so we need it on your profile.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button asChild className={blueButton}><Link to="/certification/profile">Add certificate name</Link></Button>
                </CardContent>
              </Card>
            )}

            {certificate && (
              <section className="space-y-4">
                <h2 className="text-lg font-semibold">Your Certificate</h2>
                <CertificateCard certificate={certificate} />
                {status !== 'active' && (
                  <Button asChild className={cn('w-full gap-2', blueButton)}>
                    <Link to="/certification/module/4"><RefreshCw className="h-4 w-4" />Renew Certification</Link>
                  </Button>
                )}
                {isCertified && (
                  <Button variant="outline" className="w-full gap-2" onClick={downloadDiscoveryOnePager}>
                    <Download className="h-4 w-4" />
                    Download Discovery Questions One Pager (PDF)
                  </Button>
                )}
              </section>
            )}

            <section className="space-y-3">
              <div>
                <h2 className="text-lg font-semibold">Your role</h2>
                <p className="text-sm text-muted-foreground">This appears under your name on the certificate.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Your role">
                {(Object.keys(advisorRoleLabels) as AdvisorRole[]).map((role) => {
                  const selected = progress.advisor_role === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={isSaving}
                      onClick={() => chooseRole(role)}
                      className={cn(
                        'min-w-0 rounded-lg border p-4 text-left text-sm font-medium transition-colors',
                        selected ? 'border-accent bg-accent/10 text-foreground' : 'hover:border-accent hover:bg-accent/5',
                      )}
                    >
                      {advisorRoleLabels[role]}
                    </button>
                  );
                })}
              </div>
            </section>

            {!certificate && (
              <>
                <StepProgress
                  currentStep={Math.min(completed.filter((n) => n <= 4).length + 1, 4)}
                  totalSteps={4}
                  labels={['RPRx Frame', 'Positioning', 'Discovery', 'Assessment']}
                />
                {completed.length === 0 && (
                  <Card className="border-accent/20 bg-accent/5">
                    <CardContent className="flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:p-8 sm:text-left">
                      <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full bg-accent">
                        <Award className="h-8 w-8 text-accent-foreground" />
                      </div>
                      <div className="min-w-0 flex-grow">
                        <h3 className="text-lg font-semibold">Ready to Get Certified?</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Complete 4 modules in 15-20 minutes to become an RPRx Certified Advisor.
                        </p>
                      </div>
                      <Button asChild size="lg" className={cn('gap-2', blueButton)}>
                        <Link to="/certification/module/1"><Play className="h-4 w-4" />Start Now</Link>
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </>
            )}

            <section className="space-y-4">
              <h2 className="text-lg font-semibold">Certification Modules</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {certificationModules.map((m) => (
                  <ModuleCard
                    key={m.number}
                    number={m.number}
                    title={m.title}
                    description={m.description}
                    duration={m.duration}
                    isCompleted={completed.includes(m.number)}
                    isActive={!certificate && upNext === m.number}
                    isLocked={!isModuleUnlocked(m.number, completed)}
                  />
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </CertificationLayout>
  );
}
