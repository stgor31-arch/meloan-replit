export function shouldUseSecureSessionCookie(
  env: Partial<Pick<NodeJS.ProcessEnv, "SESSION_COOKIE_SECURE">> = process.env,
): boolean {
  return env.SESSION_COOKIE_SECURE !== "false";
}
