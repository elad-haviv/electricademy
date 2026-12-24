/**
 * Every gated capability in the platform. Add new features here, then decide
 * which plan or product unlocks them in FEATURE_RULES.
 */
export const FEATURES = [
  "lessons.basic",
  "lessons.advanced",
  "community.read",
  "community.post",
  "tools.basic",
  "tools.professional",
  "simulators.free",
  "simulators.pro",
  "exams.practice",
  "license_exam",
  "blue_grid",
  "final_project",
  "final_project.preview",
] as const;

export type Feature = (typeof FEATURES)[number];
export type Plan = "anonymous" | "free" | "pro";

export interface Access {
  plan: Plan;
  /** Separately purchased products / grants, e.g. "license_exam". */
  entitlements: ReadonlySet<string>;
}

/** A plan, a product, or either of the two: `{ minPlan, entitlement }` is satisfied by whichever the user has. */
type Rule = { minPlan: Plan; entitlement?: string } | { minPlan?: undefined; entitlement: string };

const PLAN_RANK: Record<Plan, number> = { anonymous: 0, free: 1, pro: 2 };

export const FEATURE_RULES: Record<Feature, Rule> = {
  "lessons.basic": { minPlan: "anonymous" },
  "lessons.advanced": { minPlan: "pro" },
  "community.read": { minPlan: "anonymous" },
  "community.post": { minPlan: "free" },
  "tools.basic": { minPlan: "anonymous" },
  "tools.professional": { minPlan: "pro" },
  "simulators.free": { minPlan: "anonymous" },
  "simulators.pro": { minPlan: "pro" },
  "exams.practice": { minPlan: "pro" },
  license_exam: { entitlement: "license_exam" },
  blue_grid: { entitlement: "blue_grid" },
  // The final-project course is sold on its own and is also part of Pro.
  final_project: { minPlan: "pro", entitlement: "final_project" },
  // Its opening units are open to every signed-in user.
  "final_project.preview": { minPlan: "free" },
};

/** Single source of truth for authorization of gated features. */
export function can(access: Access, feature: Feature): boolean {
  const rule = FEATURE_RULES[feature];
  if (rule.minPlan !== undefined && PLAN_RANK[access.plan] >= PLAN_RANK[rule.minPlan]) return true;
  return rule.entitlement !== undefined && access.entitlements.has(rule.entitlement);
}

export const ANONYMOUS_ACCESS: Access = { plan: "anonymous", entitlements: new Set() };
