import { describe, it, expect } from 'vitest';
import { scenarios, pickRandomScenarios, scoreAnswers, isPassingScore } from './scenarios';
import { isModuleUnlocked, nextModule, certificateStatus, certificationModules } from './modules';

describe('certification assessment', () => {
  it('has 18 scenarios, each with 4 options and a valid answer', () => {
    expect(scenarios).toHaveLength(18);
    expect(new Set(scenarios.map((s) => s.id)).size).toBe(18);
    for (const s of scenarios) {
      expect(s.options).toHaveLength(4);
      expect(s.options.map((o) => o.letter)).toContain(s.correctAnswer);
    }
  });

  it('draws 10 different scenarios, in a different order between draws', () => {
    const a = pickRandomScenarios();
    expect(a).toHaveLength(10);
    expect(new Set(a.map((s) => s.id)).size).toBe(10);
    const orders = new Set(Array.from({ length: 20 }, () => pickRandomScenarios().map((s) => s.id).join(',')));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('passes at 8 of 10 and fails at 7', () => {
    const ten = scenarios.slice(0, 10);
    const answers = (correct: number) =>
      Object.fromEntries(ten.map((s, i) => [s.id, i < correct ? s.correctAnswer : 'X']));
    expect(scoreAnswers(answers(8))).toBe(8);
    expect(isPassingScore(scoreAnswers(answers(8)))).toBe(true);
    expect(isPassingScore(scoreAnswers(answers(7)))).toBe(false);
  });
});

describe('certification progress', () => {
  it('has 4 modules and unlocks them in order', () => {
    expect(certificationModules).toHaveLength(4);
    expect(isModuleUnlocked(1, [])).toBe(true);
    expect(isModuleUnlocked(2, [])).toBe(false);
    expect(isModuleUnlocked(4, [1, 2])).toBe(false);
    expect(isModuleUnlocked(4, [1, 2, 3])).toBe(true);
    expect(nextModule([1])).toBe(2);
    expect(nextModule([1, 2, 3])).toBe(4);
  });
});

describe('certificate expiration', () => {
  const today = new Date(2027, 0, 15);
  it('is active, then expiring soon within 30 days, then expired after the date', () => {
    expect(certificateStatus('2027-06-01', today)).toBe('active');
    expect(certificateStatus('2027-02-10', today)).toBe('expiring_soon');
    expect(certificateStatus('2027-01-15', today)).toBe('expiring_soon');
    expect(certificateStatus('2027-01-14', today)).toBe('expired');
  });
});
