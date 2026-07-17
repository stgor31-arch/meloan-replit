export function shouldUseSecureSessionCookie(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.SESSION_COOKIE_SECURE !== "false";
}
