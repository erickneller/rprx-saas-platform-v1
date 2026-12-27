export interface Scenario {
  id: number;
  title: string;
  prospect: string;
  primaryHorseman: 'Taxes' | 'Interest' | 'Insurance' | 'Education' | 'All';
  question: string;
  options: { letter: string; text: string }[];
  correctAnswer: string;
  explanation: string;
  talkTrack: string;
}

export const scenarios: Scenario[] = [
  {
    id: 1,
    title: "Universal RPRx Prospect",
    prospect: "I make good money, but every year it feels like there's less left over.",
    primaryHorseman: "Taxes",
    question: "What is the BEST next question to ask?",
    options: [
      { letter: "A", text: "What tax bracket are you in?" },
      { letter: "B", text: "Who prepares your taxes?" },
      { letter: "C", text: "When was the last time someone proactively looked for ways to reduce what you're paying — not just prepare the return?" },
      { letter: "D", text: "Do you itemize or take the standard deduction?" },
    ],
    correctAnswer: "C",
    explanation: "This question distinguishes between tax preparation and proactive tax planning — a key differentiator for RPRx.",
    talkTrack: "Most people get preparation — very few get proactive strategy.",
  },
  {
    id: 2,
    title: "Business Owner Cash Tight",
    prospect: "My business does $3M+ but cash feels tight.",
    primaryHorseman: "Taxes",
    question: "Which Horseman is likely hitting first?",
    options: [
      { letter: "A", text: "Insurance" },
      { letter: "B", text: "Education" },
      { letter: "C", text: "Interest" },
      { letter: "D", text: "Taxes" },
    ],
    correctAnswer: "D",
    explanation: "High revenue combined with low cash is a classic signal of tax leakage — the Taxes Horseman.",
    talkTrack: "When revenue is strong but cash feels tight, the first place to look is usually tax efficiency.",
  },
  {
    id: 3,
    title: "College Fear",
    prospect: "We have two kids and don't want college loans.",
    primaryHorseman: "Education",
    question: "What is the best positioning line?",
    options: [
      { letter: "A", text: "College is expensive" },
      { letter: "B", text: "You should open a 529" },
      { letter: "C", text: "Most families overpay because no one shows them how to position income and assets" },
      { letter: "D", text: "Do you qualify for aid?" },
    ],
    correctAnswer: "C",
    explanation: "This positions the problem as solvable and introduces the concept of strategic positioning.",
    talkTrack: "Most families overpay because no one shows them how to position income and assets for maximum aid eligibility.",
  },
  {
    id: 4,
    title: "Rising Insurance Costs",
    prospect: "My premiums keep rising every year.",
    primaryHorseman: "Insurance",
    question: "What should you avoid doing?",
    options: [
      { letter: "A", text: "Talking about structure" },
      { letter: "B", text: "Asking about their current coverage" },
      { letter: "C", text: "Recommending specific products" },
      { letter: "D", text: "Asking about their concerns" },
    ],
    correctAnswer: "C",
    explanation: "As an RPRx Certified Advisor, you should never recommend specific products — that's for the solution providers.",
    talkTrack: "I'm not here to sell you anything — I'm here to connect you with specialists who can review your structure.",
  },
  {
    id: 5,
    title: "Inconsistent Income",
    prospect: "Taxes crush me in good years, but I can't plan for bad ones.",
    primaryHorseman: "Taxes",
    question: "What is the best next question?",
    options: [
      { letter: "A", text: "How much is your income?" },
      { letter: "B", text: "Do you have a CPA?" },
      { letter: "C", text: "Do you have any income timing strategies in place?" },
      { letter: "D", text: "What are your retirement contributions?" },
    ],
    correctAnswer: "C",
    explanation: "Income timing strategies are the key to managing variable income — this opens the door to RPRx solutions.",
    talkTrack: "Income timing strategies can help you smooth out the tax burden across good and bad years.",
  },
  {
    id: 6,
    title: "Capital Gain Event",
    prospect: "I'm selling a property next year and worried about the taxes.",
    primaryHorseman: "Taxes",
    question: "What is the safest response?",
    options: [
      { letter: "A", text: "Explain how a 1031 exchange works" },
      { letter: "B", text: "Ask about the expected gain size" },
      { letter: "C", text: "There are IRS-approved ways to reduce or redirect that tax — want to explore your options?" },
      { letter: "D", text: "Recommend they speak with a tax attorney" },
    ],
    correctAnswer: "C",
    explanation: "This opens the conversation without providing specific tax advice — which you're not licensed to do.",
    talkTrack: "There are IRS-approved ways to reduce or redirect that tax. I can connect you with a specialist to explore options.",
  },
  {
    id: 7,
    title: "Heavy Debt",
    prospect: "I earn well but carry a lot of debt.",
    primaryHorseman: "Interest",
    question: "What is the best leverage question?",
    options: [
      { letter: "A", text: "What's your credit score?" },
      { letter: "B", text: "What's your total balance?" },
      { letter: "C", text: "What's your average interest rate across all debt?" },
      { letter: "D", text: "Have you looked into refinancing?" },
    ],
    correctAnswer: "C",
    explanation: "Understanding the average interest rate reveals the true cost of debt and opportunity for optimization.",
    talkTrack: "Many people are surprised by how much they're actually paying in interest when they look at the full picture.",
  },
  {
    id: 8,
    title: "Insurance Fear",
    prospect: "I'm afraid to reduce coverage — what if something happens?",
    primaryHorseman: "Insurance",
    question: "What is the best framing?",
    options: [
      { letter: "A", text: "You're probably overinsured" },
      { letter: "B", text: "Insurance is just expensive" },
      { letter: "C", text: "It's about structure, not less coverage" },
      { letter: "D", text: "You should replace your policies" },
    ],
    correctAnswer: "C",
    explanation: "This reframes the conversation from 'less coverage' to 'better structure' — a much safer approach.",
    talkTrack: "The goal isn't less coverage — it's the right structure to get more value from what you're already paying.",
  },
  {
    id: 9,
    title: "Grandparent Goal",
    prospect: "I want to help my grandkids with college, but not at the expense of my retirement.",
    primaryHorseman: "Education",
    question: "What is the best next step?",
    options: [
      { letter: "A", text: "Suggest a gift" },
      { letter: "B", text: "Open a 529 for them" },
      { letter: "C", text: "Ask how their income and assets are currently positioned" },
      { letter: "D", text: "Ask about the grandkids' GPAs" },
    ],
    correctAnswer: "C",
    explanation: "Positioning is everything — understanding current structure is the first step to finding optimization opportunities.",
    talkTrack: "Before we talk solutions, let's understand how your income and assets are currently positioned.",
  },
  {
    id: 10,
    title: "Fear Objection",
    prospect: "I don't want to mess anything up. Everything seems so complicated.",
    primaryHorseman: "All",
    question: "What is the correct response?",
    options: [
      { letter: "A", text: "It's completely safe" },
      { letter: "B", text: "Lots of other people do it" },
      { letter: "C", text: "That's exactly why specialists handle the execution" },
      { letter: "D", text: "You're overthinking it" },
    ],
    correctAnswer: "C",
    explanation: "This validates their concern and positions RPRx solution providers as the experts who handle complexity.",
    talkTrack: "That's exactly why specialists handle the execution — your job is just to see if opportunities exist.",
  },
  {
    id: 11,
    title: "How Does It Work?",
    prospect: "This sounds interesting, but how does it actually work?",
    primaryHorseman: "All",
    question: "What is the correct response?",
    options: [
      { letter: "A", text: "Explain specific tax strategies in detail" },
      { letter: "B", text: "Walk through the tax code" },
      { letter: "C", text: "RPRx identifies opportunities and connects you with specialists who execute" },
      { letter: "D", text: "Decline to answer" },
    ],
    correctAnswer: "C",
    explanation: "Keep it simple — RPRx is about identifying opportunities and connecting with specialists.",
    talkTrack: "RPRx identifies opportunities across four key areas and connects you with specialists who handle the execution.",
  },
  {
    id: 12,
    title: "Will You Be Replaced?",
    prospect: "If I use RPRx, will I still need you as my advisor?",
    primaryHorseman: "All",
    question: "What is the correct response?",
    options: [
      { letter: "A", text: "No, you won't need me" },
      { letter: "B", text: "Possibly" },
      { letter: "C", text: "RPRx makes my role more valuable — it solves problems I can't solve myself" },
      { letter: "D", text: "Change the subject" },
    ],
    correctAnswer: "C",
    explanation: "RPRx enhances the advisor relationship — it doesn't replace it.",
    talkTrack: "RPRx makes my role more valuable — it solves the funding question that I can't legally address myself.",
  },
  {
    id: 13,
    title: "Multiple Goals",
    prospect: "I want to remodel my house, pay for college, reduce taxes, and fund retirement.",
    primaryHorseman: "All",
    question: "What is the best move?",
    options: [
      { letter: "A", text: "Pick one goal to focus on" },
      { letter: "B", text: "Tell them it's unrealistic" },
      { letter: "C", text: "Map each goal to the relevant Horseman and explore opportunities" },
      { letter: "D", text: "Recommend a loan" },
    ],
    correctAnswer: "C",
    explanation: "Multiple goals can be addressed by mapping each to the Four Horsemen framework.",
    talkTrack: "Let's map each of these goals to the Four Horsemen and see where the biggest opportunities are.",
  },
  {
    id: 14,
    title: "CPA Sensitivity",
    prospect: "My CPA never mentioned any of this. Are you saying they're not doing their job?",
    primaryHorseman: "Taxes",
    question: "What is the correct framing?",
    options: [
      { letter: "A", text: "Yes, they missed it" },
      { letter: "B", text: "CPAs don't really do this" },
      { letter: "C", text: "Most CPAs focus on preparation, not proactive planning — they're different skills" },
      { letter: "D", text: "Avoid the topic" },
    ],
    correctAnswer: "C",
    explanation: "This distinguishes between preparation and planning without criticizing their CPA.",
    talkTrack: "Most CPAs focus on preparation — proactive tax planning is a specialized skill. Your CPA is great at what they do.",
  },
  {
    id: 15,
    title: "No Time",
    prospect: "I don't have time to deal with this right now.",
    primaryHorseman: "All",
    question: "What is the best response?",
    options: [
      { letter: "A", text: "It's really simple" },
      { letter: "B", text: "It's worth it" },
      { letter: "C", text: "RPRx prioritizes the highest-impact opportunities first — we focus on what matters most" },
      { letter: "D", text: "Drop the topic" },
    ],
    correctAnswer: "C",
    explanation: "This addresses the time concern by emphasizing prioritization and focus.",
    talkTrack: "We prioritize the highest-impact opportunities first, so you're not wasting time on small wins.",
  },
  {
    id: 16,
    title: "Skeptic",
    prospect: "This sounds too good to be true.",
    primaryHorseman: "All",
    question: "What is the correct response?",
    options: [
      { letter: "A", text: "Defend the approach" },
      { letter: "B", text: "Argue with them" },
      { letter: "C", text: "Healthy skepticism is smart — everything is compliant and reviewed by licensed professionals" },
      { letter: "D", text: "End the conversation" },
    ],
    correctAnswer: "C",
    explanation: "Validate their skepticism and emphasize compliance and professional oversight.",
    talkTrack: "Healthy skepticism is smart. Everything we do is compliant and reviewed by licensed professionals.",
  },
  {
    id: 17,
    title: "What's Next?",
    prospect: "Okay, I'm interested. What's the next step?",
    primaryHorseman: "All",
    question: "What is the best answer?",
    options: [
      { letter: "A", text: "Explain everything in detail" },
      { letter: "B", text: "Have them sign up immediately" },
      { letter: "C", text: "I'll connect you with an RPRx solution provider to explore your specific situation" },
      { letter: "D", text: "Wait and follow up later" },
    ],
    correctAnswer: "C",
    explanation: "The clear next step is always connecting with an RPRx solution provider.",
    talkTrack: "Great! I'll connect you with an RPRx solution provider who can explore your specific situation.",
  },
  {
    id: 18,
    title: "Core Understanding",
    prospect: "Let me make sure I understand — what exactly is RPRx?",
    primaryHorseman: "All",
    question: "What is the correct answer?",
    options: [
      { letter: "A", text: "A financial product" },
      { letter: "B", text: "A tax strategy" },
      { letter: "C", text: "A funding framework and ecosystem that helps people eliminate wealth destroyers" },
      { letter: "D", text: "A replacement for your financial advisor" },
    ],
    correctAnswer: "C",
    explanation: "RPRx is a framework and ecosystem — not a product, strategy, or advisor replacement.",
    talkTrack: "RPRx is a framework and ecosystem that helps people eliminate the four biggest wealth destroyers and redirect savings into their goals.",
  },
];

export const ASSESSMENT_QUESTION_COUNT = 10;
export const ASSESSMENT_PASS_SCORE = 8;

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Random questions and balanced, random answer positions; retain canonical letters for grading. */
export function pickRandomScenarios(
  count: number = ASSESSMENT_QUESTION_COUNT,
  random: () => number = Math.random,
): Scenario[] {
  const pool = shuffled(scenarios, random).slice(0, count);
  const slots = shuffled([0, 1, 2, 3], random);
  const positions = shuffled(pool.map((_, i) => slots[i % slots.length]), random);
  return pool.map((scenario, i) => {
    const correct = scenario.options.find((option) => option.letter === scenario.correctAnswer)!;
    const options = shuffled(scenario.options.filter((option) => option !== correct), random);
    options.splice(positions[i], 0, correct);
    return { ...scenario, options };
  });
}

/** Number of correct answers. `answers` maps scenario id -> chosen letter. */
export function scoreAnswers(answers: Record<number, string>): number {
  return scenarios.filter((s) => answers[s.id] === s.correctAnswer).length;
}

export function isPassingScore(score: number): boolean {
  return score >= ASSESSMENT_PASS_SCORE;
}
