export type HorsemanName = 'Interest' | 'Taxes' | 'Insurance' | 'Education';

export interface ModuleSummary {
  number: number;
  title: string;
  description: string;
  duration: string;
}

export const ASSESSMENT_MODULE = 4;

export const certificationModules: ModuleSummary[] = [
  { number: 1, title: 'The RPRx Frame', description: 'Understand what RPRx is and the Four Horsemen framework', duration: '2-3 min' },
  { number: 2, title: 'Advisor Positioning', description: 'Learn the 30-second explanation and transition language', duration: '5 min' },
  { number: 3, title: 'Discovery Questions', description: 'Master high-impact questions for each Horseman', duration: '5 min' },
  { number: 4, title: 'Certification Assessment', description: 'Complete 10 scenario-based questions to earn your certificate', duration: '5-7 min' },
];

export interface TextSection {
  kind: 'text';
  title: string;
  content?: string;
  items?: { horseman: HorsemanName; description: string }[];
  quote?: boolean;
  highlight?: boolean;
}

export interface DiscoverySection {
  kind: 'discovery';
  horseman: HorsemanName;
  questions: string[];
  signals: string;
  avoid: string;
}

export type ModuleSection = TextSection | DiscoverySection;

export interface LearningModule {
  title: string;
  subtitle: string;
  sections: ModuleSection[];
}

export const discoverySections: DiscoverySection[] = [
  {
    kind: 'discovery',
    horseman: 'Interest',
    questions: [
      "What's your average interest rate across all debt?",
      'How much of your monthly income goes toward debt payments?',
      'Have you looked at the true cost of borrowing over time?',
    ],
    signals: 'High debt-to-income ratio, multiple loans, refinancing mentions',
    avoid: "Don't recommend specific debt products or refinancing options",
  },
  {
    kind: 'discovery',
    horseman: 'Taxes',
    questions: [
      "When was the last time someone proactively looked for ways to reduce what you're paying?",
      'Do you have income timing strategies in place?',
      'Are you taking advantage of all available deductions and credits?',
    ],
    signals: 'High income, business owners, capital gains events',
    avoid: 'Never provide specific tax advice',
  },
  {
    kind: 'discovery',
    horseman: 'Insurance',
    questions: [
      'When was your coverage last reviewed for structure optimization?',
      'Are you paying for overlapping coverage?',
      'Does your current structure align with your actual needs?',
    ],
    signals: 'Rising premiums, multiple policies, life changes',
    avoid: "Don't recommend specific products or policy changes",
  },
  {
    kind: 'discovery',
    horseman: 'Education',
    questions: [
      'How are your income and assets currently positioned for aid eligibility?',
      'Have you explored all funding options beyond savings and loans?',
      "What's your timeline for education expenses?",
    ],
    signals: 'Multiple children, college approaching, concern about loans',
    avoid: "Don't recommend specific 529 plans or savings vehicles",
  },
];

export const learningModules: Record<number, LearningModule> = {
  1: {
    title: 'The RPRx Frame',
    subtitle: 'Understanding the Framework',
    sections: [
      {
        kind: 'text',
        title: 'What is RPRx?',
        content:
          'RPRx is a framework and ecosystem that helps people eliminate the four biggest wealth destroyers and redirect savings into their goals.',
      },
      {
        kind: 'text',
        title: 'The Four Horsemen',
        items: [
          { horseman: 'Interest', description: 'Debt, borrowing costs, opportunity cost of money' },
          { horseman: 'Taxes', description: 'Overpayment, missed strategies, poor timing' },
          { horseman: 'Insurance', description: 'Overpaying, wrong structure, uncovered risk' },
          { horseman: 'Education', description: 'Inefficient planning, financial aid mistakes' },
        ],
      },
      {
        kind: 'text',
        title: 'Key Positioning',
        content:
          'RPRx does not replace advisors — it solves the "HOW will you pay for it?" problem that advisors cannot legally execute themselves.',
        highlight: true,
      },
    ],
  },
  2: {
    title: 'Advisor Positioning',
    subtitle: 'Your Talk Track',
    sections: [
      {
        kind: 'text',
        title: '30-Second Explanation',
        content:
          '"RPRx helps clients find money they\'re unknowingly losing to interest, taxes, insurance inefficiencies, and education costs. I connect them with specialists who can recapture those dollars."',
        quote: true,
      },
      {
        kind: 'text',
        title: 'The Core Pattern',
        content: 'Ask the question: "HOW are you going to pay for X?" — then position RPRx as the solution framework.',
      },
      {
        kind: 'text',
        title: 'Transition Language',
        content:
          'Use this to keep your client relationship safe: "I\'ll connect you with an RPRx solution provider to explore options. I remain your primary advisor for your investment/insurance needs."',
        quote: true,
      },
      {
        kind: 'text',
        title: 'Downloadable Resource',
        content:
          'After completing certification, you\'ll receive the "RPRx Discovery Questions — Advisor One Pager" PDF.',
        highlight: true,
      },
    ],
  },
  3: {
    title: 'Discovery Questions',
    subtitle: 'Questions by Horseman',
    sections: discoverySections,
  },
};

export type AdvisorRole = 'financial_advisor' | 'life_insurance_agent' | 'both';

export const advisorRoleLabels: Record<AdvisorRole, string> = {
  financial_advisor: 'Financial Advisor',
  life_insurance_agent: 'Life Insurance Agent',
  both: 'Financial Advisor & Life Insurance Agent',
};

/** A module opens once the one before it is completed. */
export function isModuleUnlocked(moduleNumber: number, completed: number[]): boolean {
  if (moduleNumber <= 1) return true;
  for (let n = 1; n < moduleNumber; n++) {
    if (!completed.includes(n)) return false;
  }
  return true;
}

/** The module the learner should do next (4 once all lessons are done). */
export function nextModule(completed: number[]): number {
  for (let n = 1; n < ASSESSMENT_MODULE; n++) {
    if (!completed.includes(n)) return n;
  }
  return ASSESSMENT_MODULE;
}

export const CERTIFICATE_VALID_MONTHS = 12;
export const RENEWAL_WINDOW_DAYS = 30;

export type CertificateStatus = 'active' | 'expiring_soon' | 'expired';

/** Dates are yyyy-MM-dd; a certificate is valid through its expiration date. */
export function certificateStatus(expirationDate: string, today: Date = new Date()): CertificateStatus {
  const [y, m, d] = expirationDate.split('-').map(Number);
  const expiry = new Date(y, m - 1, d);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysLeft = Math.round((expiry.getTime() - start.getTime()) / 86_400_000);
  if (daysLeft < 0) return 'expired';
  if (daysLeft <= RENEWAL_WINDOW_DAYS) return 'expiring_soon';
  return 'active';
}
