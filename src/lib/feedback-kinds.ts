export const FEEDBACK_KINDS = {
  general: { label: "Feedback" },
  idea: { label: "Idea" },
  bug: { label: "Problem" },
} as const;
export type FeedbackKind = keyof typeof FEEDBACK_KINDS;

export const FEEDBACK_MAX = 2000;
