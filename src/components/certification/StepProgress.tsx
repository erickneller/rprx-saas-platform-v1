import { cn } from '@/lib/utils';

interface StepProgressProps {
  currentStep: number;
  totalSteps: number;
  labels?: string[];
}

export function StepProgress({ currentStep, totalSteps, labels }: StepProgressProps) {
  const step = Math.min(currentStep, totalSteps);
  const percent = Math.round((step / totalSteps) * 100);

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-foreground">Step {step} of {totalSteps}</span>
        <span className="text-sm text-muted-foreground">{percent}% complete</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-accent transition-all duration-500 ease-out" style={{ width: `${percent}%` }} />
      </div>
      {labels && (
        <div className="mt-3 flex justify-between">
          {labels.map((label, index) => (
            <div key={label} className={cn('flex flex-col items-center', index + 1 <= step ? 'text-accent' : 'text-muted-foreground')}>
              <div
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium',
                  index + 1 < step
                    ? 'bg-accent text-accent-foreground'
                    : index + 1 === step
                    ? 'border-2 border-accent bg-card text-accent'
                    : 'border-2 border-muted bg-card text-muted-foreground',
                )}
              >
                {index + 1}
              </div>
              <span className="mt-1 hidden text-xs sm:block">{label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
