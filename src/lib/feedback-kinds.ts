export const FEEDBACK_KINDS = {
  general: { label: "Feedback", githubLabel: "feedback" },
  idea: { label: "Idea", githubLabel: "enhancement" },
  bug: { label: "Problem", githubLabel: "bug" },
} as const;
export type FeedbackKind = keyof typeof FEEDBACK_KINDS;

export const FEEDBACK_MAX = 2000;
