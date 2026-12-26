/** The name a member chose, in their profile. Browser-safe. */

/** Names that would look like the site's team. */
export const RESERVED = /צוות|מנהל|הנהל|מנחה|admin|moderator|electricademy|אלקטריקדמי/i;

/** The name as it is saved, or what is wrong with it. Two names that differ only in case are the same (a unique index). */
export function checkName(typed: string, manager = false): { name: string } | { error: string } {
  const name = typed.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (name.length < 2) return { error: "כינוי צריך לפחות שתי אותיות." };
  if (name.length > 30) return { error: "הכינוי ארוך מדי. אפשר עד 30 תווים." };
  if (!/^[\p{L}\p{M}\p{N} .'"׳״_-]+$/u.test(name) || !/\p{L}/u.test(name)) return { error: "בכינוי אפשר להשתמש באותיות, במספרים וברווחים." };
  if (!manager && RESERVED.test(name)) return { error: "השם הזה שמור לצוות האתר. בחרו שם אחר." };
  return { name };
}
