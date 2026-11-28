import { and, eq, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { AppError, ERROR_IDS } from "@/constants/errorIds";
import type * as schema from "@/db/schema";
import { persons } from "@/db/schema/persons";
import { assertReferenceVisible } from "@/features/permissions/referenceCheck";
import { err, ok, type Result } from "@/types/result";
import type { LeadSession } from "./leadActions";

type Db = NodePgDatabase<typeof schema>;

// Restrict this repair to admins: regular editors cannot tell absent from hidden relationships.
export function personAttachmentPolicyError(
  session: LeadSession,
  personId: string | undefined,
  convertedDealId: string | null,
): AppError | null {
  if (personId === undefined) return null;
  if (!session.isAdmin)
    return new AppError(ERROR_IDS.PERM_DENIED, "Not permitted to attach a person");
  if (convertedDealId !== null) {
    return new AppError(ERROR_IDS.LEAD_UPDATE_INPUT_INVALID, "Cannot attach to a converted lead");
  }
  return null;
}

// Called inside the lead update transaction so the shared person lock remains held through
// the compare-and-swap write. The lead's person column has no database foreign key.
export async function validateLeadPersonAssociation(
  tx: Db,
  session: LeadSession,
  personId: string,
  leadOrgId: string | null,
  signal: AbortSignal,
): Promise<Result<void, AppError>> {
  const initialRef = await assertReferenceVisible(
    tx,
    session,
    { kind: "person", id: personId },
    signal,
  );
  if (!initialRef.ok) return initialRef;

  const [person] = await tx
    .select({ id: persons.id, orgId: persons.orgId })
    .from(persons)
    .where(and(eq(persons.id, personId), isNull(persons.deletedAt)))
    .for("share");
  const ref = await assertReferenceVisible(tx, session, { kind: "person", id: personId }, signal);
  if (!ref.ok) return ref;
  if (person === undefined) return err(new AppError(ERROR_IDS.CONTACT_NOT_FOUND, "not found"));

  // An absent organization and one redacted from the actor must have the same outcome.
  // Unknown membership is not proof that the records belong together.
  if (leadOrgId === null || person.orgId === null) {
    return err(new AppError(ERROR_IDS.CONTACT_NOT_FOUND, "not found"));
  }
  for (const orgId of new Set([leadOrgId, person.orgId])) {
    const org = await assertReferenceVisible(
      tx,
      session,
      { kind: "organization", id: orgId },
      signal,
    );
    if (!org.ok) return err(new AppError(ERROR_IDS.CONTACT_NOT_FOUND, "not found"));
  }
  if (leadOrgId !== person.orgId) {
    return err(
      new AppError(
        ERROR_IDS.LEAD_UPDATE_INPUT_INVALID,
        "person organization differs from lead organization",
      ),
    );
  }
  return ok(undefined);
}
