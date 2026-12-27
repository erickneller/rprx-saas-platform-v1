import { useState } from 'react';
import { ArrowRight, CheckCircle2, Lightbulb, Loader2, MessageSquare, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { Scenario } from '@/lib/certification/scenarios';

interface ScenarioQuestionProps {
  scenario: Scenario;
  questionNumber: number;
  totalQuestions: number;
  onAnswer: (letter: string) => void;
  onNext: () => void;
  isSubmitting?: boolean;
}

/** Render with key={scenario.id} so the selection resets for each scenario. */
export function ScenarioQuestion({ scenario, questionNumber, totalQuestions, onAnswer, onNext, isSubmitting }: ScenarioQuestionProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const isCorrect = selected === scenario.correctAnswer;
  const isLast = questionNumber >= totalQuestions;

  const handleSubmit = () => {
    if (!selected) return;
    setShowResult(true);
    onAnswer(selected);
  };

  return (
    <div className="space-y-6">
      <Card className="border-l-4 border-l-accent">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-accent">Scenario {questionNumber} of {totalQuestions}</span>
            <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
              {scenario.primaryHorseman === 'All' ? 'All Horsemen' : `${scenario.primaryHorseman} Horseman`}
            </span>
          </div>
          <CardTitle className="text-lg">{scenario.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg bg-secondary/50 p-4">
            <p className="flex items-start gap-2 text-sm italic text-foreground">
              <MessageSquare className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
              <span>"{scenario.prospect}"</span>
            </p>
          </div>
        </CardContent>
      </Card>

      <div>
        <h3 className="mb-4 text-base font-semibold text-foreground">{scenario.question}</h3>
        <div className="space-y-3" role="radiogroup" aria-label={scenario.question}>
          {scenario.options.map((option, index) => {
            const isSelected = selected === option.letter;
            const isAnswer = option.letter === scenario.correctAnswer;
            return (
              <button
                key={option.letter}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => !showResult && setSelected(option.letter)}
                disabled={showResult}
                className={cn(
                  'w-full rounded-lg border p-4 text-left transition-all duration-200',
                  !showResult && 'hover:border-accent hover:bg-accent/5',
                  isSelected && !showResult && 'border-accent bg-accent/5',
                  showResult && isAnswer && 'border-success bg-success/10',
                  showResult && isSelected && !isAnswer && 'border-destructive bg-destructive/10',
                )}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-sm font-medium',
                      showResult && isAnswer
                        ? 'bg-success text-success-foreground'
                        : showResult && isSelected
                        ? 'bg-destructive text-destructive-foreground'
                        : isSelected
                        ? 'bg-accent text-accent-foreground'
                        : 'bg-secondary text-secondary-foreground',
                    )}
                  >
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span className="min-w-0 text-sm">{option.text}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {showResult && (
        <div className="space-y-4">
          <div className={cn('flex items-start gap-3 rounded-lg p-4', isCorrect ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive')}>
            {isCorrect ? <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0" /> : <XCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />}
            <div>
              <p className="font-semibold">{isCorrect ? 'Correct!' : 'Not quite right'}</p>
              <p className="mt-1 text-sm text-foreground">{scenario.explanation}</p>
            </div>
          </div>
          <div className="rounded-lg border border-accent/30 bg-accent/5 p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-accent">
              <Lightbulb className="h-4 w-4" />
              Suggested Talk Track
            </div>
            <p className="mt-2 text-sm text-foreground">"{scenario.talkTrack}"</p>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        {!showResult ? (
          <Button onClick={handleSubmit} disabled={!selected} className="bg-accent text-accent-foreground hover:bg-accent/90">
            Submit Answer
          </Button>
        ) : (
          <Button onClick={onNext} disabled={isSubmitting} className="gap-2 bg-accent text-accent-foreground hover:bg-accent/90">
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isLast ? 'View Results' : 'Next Scenario'}
            {!isLast && <ArrowRight className="h-4 w-4" />}
          </Button>
        )}
      </div>
    </div>
  );
}
