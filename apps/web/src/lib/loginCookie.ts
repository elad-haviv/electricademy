/** The cookie that remembers which code this browser asked for: "<id>.<email>". It holds no code and proves nothing by itself. */
export const LOGIN_CODE_COOKIE = "electricademy.login-code";

export function readLoginCookie(value: string | undefined): { id: string; email: string } | null {
  const dot = value?.indexOf(".") ?? -1;
  return value && dot > 0 ? { id: value.slice(0, dot), email: value.slice(dot + 1) } : null;
}

/** `email`: a code was sent to it and is awaited; `sent`: when, in this visit to the page. */
export type LoginCodeState = { email: string | null; sent?: number; error?: string };
