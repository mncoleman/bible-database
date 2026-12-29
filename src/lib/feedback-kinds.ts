export const FEEDBACK_KINDS = {
  general: { label: "Feedback" },
  idea: { label: "Idea" },
  bug: { label: "Problem" },
  resource: { label: "Resources" },
} as const;
export type FeedbackKind = keyof typeof FEEDBACK_KINDS;

/** What the feedback button offers. Resources come from the Resources page. */
export const PICKABLE_KINDS = ["general", "idea", "bug"] as const satisfies FeedbackKind[];

export const FEEDBACK_MAX = 2000;
