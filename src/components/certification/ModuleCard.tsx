import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Check, Lock, Play } from 'lucide-react';

interface ModuleCardProps {
  number: number;
  title: string;
  description: string;
  duration: string;
  isCompleted: boolean;
  isActive: boolean;
  isLocked: boolean;
}

export function ModuleCard({ number, title, description, duration, isCompleted, isActive, isLocked }: ModuleCardProps) {
  const card = (
    <Card
      className={cn(
        'h-full transition-all duration-200',
        isActive && 'ring-2 ring-accent',
        isCompleted && 'border-success/30 bg-success/5',
        isLocked ? 'cursor-not-allowed opacity-60' : 'hover:-translate-y-0.5 hover:shadow-md',
      )}
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-lg text-sm font-semibold',
              isCompleted
                ? 'bg-success text-success-foreground'
                : isActive
                ? 'bg-accent text-accent-foreground'
                : 'bg-secondary text-secondary-foreground',
            )}
          >
            {isCompleted ? <Check className="h-5 w-5" /> : number}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{duration}</span>
            {isLocked && <Lock className="h-4 w-4 text-muted-foreground" aria-label="Locked" />}
            {isActive && !isCompleted && <Play className="h-4 w-4 text-accent" />}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <CardTitle className="mb-1 text-base">{title}</CardTitle>
        <CardDescription className="text-sm">{description}</CardDescription>
      </CardContent>
    </Card>
  );

  if (isLocked) return <div aria-disabled="true">{card}</div>;
  return (
    <Link to={`/certification/module/${number}`} className="block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent">
      {card}
    </Link>
  );
}
