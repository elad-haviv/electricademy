/** What gives XP, in one place: the actions that add it and the explanation in the personal area read it from here. */
export const LESSON_XP = 10;
/** For finishing a simulator module, awarded once per module. */
export const SIM_MODULE_XP = 20;

/** What is given through giveXp and takeBackXp (lib/xpStore.ts), and how much. */
export const XP_KINDS = {
  /** A licensing exam with every question answered, once per level, or the final exam of a course. */
  exam: 30,
  /** A reply that was marked as the one that helped, in the community or under a licensing question. */
  help: 15,
  /** A report of a mistake in the content that a manager accepted. */
  feedback: 20,
} as const;
export type XpKind = keyof typeof XP_KINDS;

/** The most that count in 24 hours, so that two accounts cannot mark each other's replies all day. */
export const XP_DAILY: Partial<Record<XpKind, number>> & { help: number } = { help: 10 };
