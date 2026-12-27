import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ScenarioQuestion } from './ScenarioQuestion';
import { scenarios } from '@/lib/certification/scenarios';

afterEach(cleanup);

describe('randomized certification answers', () => {
  const source = scenarios[0];
  const scenario = { ...source, options: [source.options[2], source.options[0], source.options[3], source.options[1]] };

  it('displays A–D in order, keeps selections stable, and submits the canonical correct answer', () => {
    const onAnswer = vi.fn();
    const props = { scenario, questionNumber: 1, totalQuestions: 10, onAnswer, onNext: vi.fn() };
    const view = render(<ScenarioQuestion {...props} />);
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.textContent?.trim().slice(0, 1))).toEqual(['A', 'B', 'C', 'D']);
    fireEvent.click(radios[0]);
    view.rerender(<ScenarioQuestion {...props} isSubmitting={false} />);
    expect(screen.getAllByRole('radio')[0]).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Submit Answer' }));
    expect(onAnswer).toHaveBeenCalledWith('C');
    expect(screen.getByText('Correct!')).toBeInTheDocument();
  });

  it('does not treat the displayed C position as correct when it contains a wrong answer', () => {
    const onAnswer = vi.fn();
    render(<ScenarioQuestion scenario={scenario} questionNumber={1} totalQuestions={10} onAnswer={onAnswer} onNext={vi.fn()} />);
    fireEvent.click(screen.getAllByRole('radio')[2]);
    fireEvent.click(screen.getByRole('button', { name: 'Submit Answer' }));
    expect(onAnswer).toHaveBeenCalledWith('D');
    expect(screen.getByText('Not quite right')).toBeInTheDocument();
  });
});