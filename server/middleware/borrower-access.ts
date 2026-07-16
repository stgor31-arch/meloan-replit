import { getBorrowerAccessGrant } from "../domain/borrower-session";
import { getInvitationAvailability } from "../domain/invitations";

interface InvitationAccessRepository {
  findById(id: string): Promise<
    | {
        id: string;
        loanId: string;
        expiresAt: Date;
        revokedAt: Date | null;
      }
    | undefined
  >;
}

export async function hasActiveBorrowerAccess(
  request: unknown,
  loanId: string,
  repository: InvitationAccessRepository,
  now = new Date(),
): Promise<boolean> {
  const grant = getBorrowerAccessGrant(request as any, loanId);
  if (!grant) return false;
  if (grant.kind === "loan") return true;
  const invitation = await repository.findById(grant.invitationId);
  if (!invitation || invitation.loanId !== loanId) return false;
  return getInvitationAvailability(invitation, now) === "active";
}
