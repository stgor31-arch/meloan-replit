import type { RequestHandler } from "express";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export const setSecurityHeaders: RequestHandler = (_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    res.setHeader("Content-Security-Policy", "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' https://telegram.org; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https:; frame-src https://oauth.telegram.org https://telegram.org");
  }
  next();
};

function requestSource(req: Parameters<RequestHandler>[0]) {
  const value = req.get("origin") || req.get("referer");
  if (!value) return null;
  try { return new URL(value); } catch { return null; }
}

export const requireSameOriginForSessionMutation: RequestHandler = (req, res, next) => {
  if (SAFE_METHODS.has(req.method) || !req.headers.cookie) return next();
  const source = requestSource(req);
  const expectedOrigin = `${req.protocol}://${req.get("host")}`;
  if (!source || source.origin !== expectedOrigin) {
    return res.status(403).json({ message: "Cross-site request rejected" });
  }
  next();
};
