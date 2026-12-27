import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, DollarSign, FileText, GraduationCap, Loader2, Lock, RefreshCw, Shield, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { CertificationLayout } from '@/components/certification/CertificationLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CertificateCard } from '@/components/certification/CertificateCard';
import { ScenarioQuestion } from '@/components/certification/ScenarioQuestion';
import { StepProgress } from '@/components/certification/StepProgress';
import { useCertification, type AssessmentResult } from '@/hooks/useCertification';
import { useProfile } from '@/hooks/useProfile';
import { cn } from '@/lib/utils';
import {
  ASSESSMENT_MODULE,
  isModuleUnlocked,
  learningModules,
  type HorsemanName,
  type LearningModule,
} from '@/lib/certification/modules';
import { ASSESSMENT_PASS_SCORE, ASSESSMENT_QUESTION_COUNT, pickRandomScenarios } from '@/lib/certification/scenarios';

const blueButton = 'bg-accent text-accent-foreground hover:bg-accent/90';
const crumbs = (label: string) => [{ label: 'Advisor Certification', href: '/certification' }, { label }];

const horsemanIcons: Record<HorsemanName, typeof DollarSign> = {
  Interest: DollarSign,
  Taxes: FileText,
  Insurance: Shield,
  Education: GraduationCap,
};

function HorsemanIcon({ name }: { name: HorsemanName }) {
  const Icon = horsemanIcons[name];
  return (
    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
      <Icon className="h-5 w-5" />
    </div>
  );
}

function Notice({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="space-y-4 p-8 text-center">
        <Lock className="mx-auto h-8 w-8 text-muted-foreground" />
        <div>
          <p className="font-medium">{title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{body}</p>
        </div>
        {children ?? (
          <Button asChild variant="outline"><Link to="/certification">Back to certification</Link></Button>
        )}
      </CardContent>
    </Card>
  );
}

function Lesson({ moduleNumber, content }: { moduleNumber: number; content: LearningModule }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { completeModule, isSaving } = useCertification();
  const total = content.sections.length;
  const requested = Number.parseInt(searchParams.get('step') ?? '1', 10);
  const step = Number.isFinite(requested) ? Math.min(Math.max(requested, 1), total) : 1;
  const section = content.sections[step - 1];

  const goTo = (n: number) =>
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('step', String(n));
      return next;
    });

  const finish = async () => {
    try {
      await completeModule(moduleNumber);
      navigate(`/certification/module/${moduleNumber + 1}`);
    } catch {
      toast.error('We could not save your progress. Please try again.');
    }
  };

  return (
    <>
      <StepProgress currentStep={step} totalSteps={total} />
      <Card>
        <CardHeader>
          <div className="text-sm font-medium text-accent">Module {moduleNumber}</div>
          <CardTitle className="text-xl">{content.title}</CardTitle>
          <p className="text-muted-foreground">{content.subtitle}</p>
        </CardHeader>
        <CardContent className="space-y-6">
          {section.kind === 'discovery' ? (
            <>
              <div className="flex items-center gap-3">
                <HorsemanIcon name={section.horseman} />
                <h3 className="text-lg font-semibold">{section.horseman} Horseman</h3>
              </div>
              <div>
                <h4 className="mb-3 font-medium">High-Impact Questions</h4>
                <ul className="space-y-2">
                  {section.questions.map((q) => (
                    <li key={q} className="flex items-start gap-2 text-sm">
                      <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-accent" />
                      <span className="min-w-0">"{q}"</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg bg-secondary/50 p-4">
                <h4 className="mb-2 text-sm font-medium">Signals to Listen For</h4>
                <p className="text-sm text-muted-foreground">{section.signals}</p>
              </div>
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                <h4 className="mb-2 text-sm font-medium text-destructive">What NOT to Do</h4>
                <p className="text-sm text-muted-foreground">{section.avoid}</p>
              </div>
            </>
          ) : (
            <>
              <h3 className="text-lg font-semibold">{section.title}</h3>
              {section.content && (
                <div
                  className={cn(
                    'rounded-lg',
                    section.highlight && 'border border-accent/20 bg-accent/5 p-4',
                    section.quote && 'bg-secondary/50 p-4 italic',
                  )}
                >
                  <p className="text-sm leading-relaxed">{section.content}</p>
                </div>
              )}
              {section.items && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {section.items.map((item) => (
                    <div key={item.horseman} className="flex items-start gap-3 rounded-lg border p-4">
                      <HorsemanIcon name={item.horseman} />
                      <div className="min-w-0">
                        <h4 className="font-medium">{item.horseman}</h4>
                        <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between gap-3">
        {step > 1 ? (
          <Button variant="outline" onClick={() => goTo(step - 1)} className="gap-2">
            <ArrowLeft className="h-4 w-4" />Previous
          </Button>
        ) : (
          <Button asChild variant="outline" className="gap-2">
            <Link to="/certification"><ArrowLeft className="h-4 w-4" />Overview</Link>
          </Button>
        )}
        {step < total ? (
          <Button onClick={() => goTo(step + 1)} className={cn('gap-2', blueButton)}>
            Next<ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button onClick={finish} disabled={isSaving} className="gap-2 bg-success text-success-foreground hover:bg-success/90">
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            Complete &amp; Continue<ArrowRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </>
  );
}

function Assessment() {
  const { submitAssessment } = useCertification();
  const [scenarios, setScenarios] = useState(() => pickRandomScenarios());
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const current = scenarios[index];

  const handleNext = async () => {
    if (index < scenarios.length - 1) {
      setIndex(index + 1);
      return;
    }
    try {
      setResult(await submitAssessment.mutateAsync(answers));
    } catch (e) {
      toast.error((e as Error)?.message || 'We could not save your assessment. Please try again.');
    }
  };

  const retake = () => {
    setScenarios(pickRandomScenarios());
    setIndex(0);
    setAnswers({});
    setResult(null);
  };

  if (result) {
    return (
      <div className="space-y-6">
        <Card className={cn('border-2', result.passed ? 'border-success bg-success/5' : 'border-destructive bg-destructive/5')}>
          <CardContent className="p-8 text-center">
            {result.passed ? (
              <CheckCircle2 className="mx-auto h-16 w-16 text-success" />
            ) : (
              <XCircle className="mx-auto h-16 w-16 text-destructive" />
            )}
            <h2 className="mt-4 text-2xl font-bold">{result.passed ? 'Congratulations!' : 'Not Quite There'}</h2>
            <p className="mt-2 text-muted-foreground">
              You scored {result.score} out of {ASSESSMENT_QUESTION_COUNT} (
              {result.passed ? 'Pass' : `Need ${ASSESSMENT_PASS_SCORE} to pass`})
            </p>
          </CardContent>
        </Card>

        {result.passed && result.certificate && <CertificateCard certificate={result.certificate} />}

        <div className="flex flex-col gap-3 sm:flex-row">
          {!result.passed && (
            <Button onClick={retake} className={cn('flex-1 gap-2', blueButton)}>
              <RefreshCw className="h-4 w-4" />Retake Assessment
            </Button>
          )}
          <Button asChild variant={result.passed ? 'default' : 'outline'} className={cn('flex-1', result.passed && blueButton)}>
            <Link to="/certification">{result.passed ? 'Back to certification' : 'Review Modules'}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <StepProgress currentStep={index + 1} totalSteps={scenarios.length} />
      <ScenarioQuestion
        key={current.id}
        scenario={current}
        questionNumber={index + 1}
        totalQuestions={scenarios.length}
        onAnswer={(letter) => setAnswers((prev) => ({ ...prev, [current.id]: letter }))}
        onNext={handleNext}
        isSubmitting={submitAssessment.isPending}
      />
    </>
  );
}

export default function CertificationModule() {
  const { moduleId } = useParams();
  const { profile, isLoading: profileLoading } = useProfile();
  const { progress, isLoading, error } = useCertification();

  const moduleNumber = /^[1-4]$/.test(moduleId ?? '') ? Number(moduleId) : null;
  const isAssessment = moduleNumber === ASSESSMENT_MODULE;
  const lesson = moduleNumber && !isAssessment ? learningModules[moduleNumber] : null;
  const title = isAssessment ? 'Certification Assessment' : lesson?.title ?? 'Module not found';

  let body: React.ReactNode;
  if (moduleNumber === null) {
    body = <Notice title="We couldn't find that module." body="The certification has 4 modules." />;
  } else if (isLoading || profileLoading) {
    body = <Skeleton className="h-80 rounded-lg" />;
  } else if (error) {
    body = <Notice title="The certification isn't available right now." body="Please try again in a little while." />;
  } else if (!isModuleUnlocked(moduleNumber, progress.modules_completed)) {
    body = <Notice title="This module is still locked." body="Finish the earlier modules first, then come back." />;
  } else if (isAssessment && !profile?.full_name?.trim()) {
    body = (
      <Notice title="Add your name first" body="Your full name is printed on your certificate, so we need it on your profile.">
        <Button asChild className={blueButton}><Link to="/certification/profile">Add certificate name</Link></Button>
      </Notice>
    );
  } else if (isAssessment) {
    body = <Assessment />;
  } else {
    body = <Lesson key={moduleNumber} moduleNumber={moduleNumber} content={lesson!} />;
  }

  return (
    <CertificationLayout title={title} breadcrumbs={crumbs(title)}>
      <div className="mx-auto max-w-2xl space-y-6 p-4 md:p-6">{body}</div>
    </CertificationLayout>
  );
}
