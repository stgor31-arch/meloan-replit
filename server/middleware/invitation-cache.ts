import type { RequestHandler } from "express";

const INVITATION_PATH = /^\/api\/invitations(?:\/|$)/i;
const INVITATION_CREATION_PATH = /^\/api\/loans\/[^/]+\/invitations\/?$/i;

export const setSensitiveInvitationCacheControl: RequestHandler = (req, res, next) => {
  if (INVITATION_PATH.test(req.path) || INVITATION_CREATION_PATH.test(req.path)) {
    res.setHeader("Cache-Control", "no-store, private");
  }
  next();
};
