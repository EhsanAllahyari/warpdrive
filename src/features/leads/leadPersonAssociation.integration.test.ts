import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { organizations, persons } from "@/db/schema";
import { leads } from "@/db/schema/leads";
import { withTestDb } from "@/db/testing";
import { seedUser } from "@/db/testing/factories";
import type { LeadSession } from "./leadActions";
import { getLeadById } from "./leadRepo";
import { updateLead } from "./leadUpdate";

const signal = () => new AbortController().signal;
function session(
  userId: string,
  flags: Record<string, boolean> = { "deal.edit_own": true },
): LeadSession {
  return {
    userId,
    isAdmin: false,
    isActive: true,
    sessionLive: true,
    visibilityGroupIds: [],
    managedUserIds: [],
    primaryVisibilityGroupId: null,
    flags,
  };
}

describe("attaching an existing person to a lead", () => {
  it("links an existing visible person and resolves the name in lead reads without creating records", async () => {
    await withTestDb(async (db) => {
      const owner = await seedUser(db);
      const [org] = await db
        .insert(organizations)
        .values({ name: "Acme", ownerId: owner.id, visibilityLevel: "all" })
        .returning();
      if (!org) throw new Error("missing organization");
      const [person] = await db
        .insert(persons)
        .values({ name: "Test Buyer", ownerId: owner.id, orgId: org.id, visibilityLevel: "all" })
        .returning();
      const [lead] = await db
        .insert(leads)
        .values({ title: "Existing", ownerId: owner.id, orgId: org.id, visibilityLevel: "all" })
        .returning();
      if (!person || !lead) throw new Error("missing fixture");
      const result = await updateLead(
        db,
        session(owner.id),
        { leadId: lead.id, expectedUpdatedAt: lead.updatedAt.toISOString(), personId: person.id },
        signal(),
      );
      expect(result.ok).toBe(true);
      const [saved] = await db.select().from(leads).where(eq(leads.id, lead.id));
      expect(saved).toMatchObject({ personId: person.id, orgId: org.id });
      expect(await db.select().from(leads)).toHaveLength(1);
      expect(await db.select().from(persons)).toHaveLength(1);
      expect(await getLeadById(db, session(owner.id), lead.id, signal())).toMatchObject({
        personId: person.id,
        personName: "Test Buyer",
        orgId: org.id,
      });
    });
  });

  it("rejects hidden, missing, and deleted people without leaking which case occurred", async () => {
    await withTestDb(async (db) => {
      const owner = await seedUser(db);
      const other = await seedUser(db);
      const [lead] = await db
        .insert(leads)
        .values({ title: "Existing", ownerId: owner.id, visibilityLevel: "all" })
        .returning();
      const [hidden] = await db
        .insert(persons)
        .values({ name: "Hidden", ownerId: other.id, visibilityLevel: "owner" })
        .returning();
      const [deleted] = await db
        .insert(persons)
        .values({
          name: "Deleted",
          ownerId: owner.id,
          visibilityLevel: "all",
          deletedAt: new Date(),
        })
        .returning();
      if (!lead || !hidden || !deleted) throw new Error("missing fixture");
      for (const personId of [hidden.id, deleted.id, randomUUID()]) {
        const result = await updateLead(
          db,
          session(owner.id),
          { leadId: lead.id, expectedUpdatedAt: lead.updatedAt.toISOString(), personId },
          signal(),
        );
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.error.id).toBe("E_CONTACT_001");
      }
      const [saved] = await db.select().from(leads).where(eq(leads.id, lead.id));
      expect(saved?.personId).toBeNull();
    });
  });

  it("rejects a person associated with a different known organization", async () => {
    await withTestDb(async (db) => {
      const owner = await seedUser(db);
      const orgs = await db
        .insert(organizations)
        .values([
          { name: "A", ownerId: owner.id, visibilityLevel: "all" },
          { name: "B", ownerId: owner.id, visibilityLevel: "all" },
        ])
        .returning();
      const [person] = await db
        .insert(persons)
        .values({ name: "Buyer", ownerId: owner.id, orgId: orgs[1]?.id, visibilityLevel: "all" })
        .returning();
      const [lead] = await db
        .insert(leads)
        .values({
          title: "Existing",
          ownerId: owner.id,
          orgId: orgs[0]?.id,
          visibilityLevel: "all",
        })
        .returning();
      if (!person || !lead || orgs.length !== 2) throw new Error("missing fixture");
      const result = await updateLead(
        db,
        session(owner.id),
        { leadId: lead.id, expectedUpdatedAt: lead.updatedAt.toISOString(), personId: person.id },
        signal(),
      );
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.id).toBe("E_LEAD_006");
      const [saved] = await db.select().from(leads).where(eq(leads.id, lead.id));
      expect(saved).toMatchObject({ personId: null, orgId: orgs[0]?.id });
    });
  });

  it("cannot replace an existing association or use a stale lead version", async () => {
    await withTestDb(async (db) => {
      const owner = await seedUser(db);
      const people = await db
        .insert(persons)
        .values([
          { name: "One", ownerId: owner.id, visibilityLevel: "all" },
          { name: "Two", ownerId: owner.id, visibilityLevel: "all" },
        ])
        .returning();
      if (!people[0] || !people[1]) throw new Error("missing fixture");
      const [lead] = await db
        .insert(leads)
        .values({
          title: "Existing",
          ownerId: owner.id,
          personId: people[0].id,
          visibilityLevel: "all",
        })
        .returning();
      if (!lead) throw new Error("missing lead");
      for (const expectedUpdatedAt of [lead.updatedAt.toISOString(), "2000-01-01T00:00:00.000Z"]) {
        const result = await updateLead(
          db,
          session(owner.id),
          { leadId: lead.id, expectedUpdatedAt, personId: people[1].id },
          signal(),
        );
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.error.id).toBe("E_LEAD_007");
      }
      const [saved] = await db.select().from(leads).where(eq(leads.id, lead.id));
      expect(saved?.personId).toBe(people[0].id);
    });
  });

  it("requires lead edit permission even for a visible target", async () => {
    await withTestDb(async (db) => {
      const owner = await seedUser(db);
      const viewer = await seedUser(db);
      const [person] = await db
        .insert(persons)
        .values({ name: "Buyer", ownerId: owner.id, visibilityLevel: "all" })
        .returning();
      const [lead] = await db
        .insert(leads)
        .values({ title: "Existing", ownerId: owner.id, visibilityLevel: "all" })
        .returning();
      if (!person || !lead) throw new Error("missing fixture");
      const result = await updateLead(
        db,
        session(viewer.id, {}),
        { leadId: lead.id, expectedUpdatedAt: lead.updatedAt.toISOString(), personId: person.id },
        signal(),
      );
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.id).toBe("E_PERM_001");
      const [saved] = await db.select().from(leads).where(eq(leads.id, lead.id));
      expect(saved?.personId).toBeNull();
    });
  });

  it("rejects a stale version even if the lead is still unlinked", async () => {
    await withTestDb(async (db) => {
      const owner = await seedUser(db);
      const [person] = await db
        .insert(persons)
        .values({ name: "Buyer", ownerId: owner.id, visibilityLevel: "all" })
        .returning();
      const [lead] = await db
        .insert(leads)
        .values({ title: "Existing", ownerId: owner.id, visibilityLevel: "all" })
        .returning();
      if (!person || !lead) throw new Error("missing fixture");
      const result = await updateLead(
        db,
        session(owner.id),
        { leadId: lead.id, expectedUpdatedAt: "2000-01-01T00:00:00.000Z", personId: person.id },
        signal(),
      );
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.id).toBe("E_LEAD_007");
      const [saved] = await db.select().from(leads).where(eq(leads.id, lead.id));
      expect(saved?.personId).toBeNull();
    });
  });

  it("does not disclose a hidden organization through mismatch details", async () => {
    await withTestDb(async (db) => {
      const owner = await seedUser(db);
      const other = await seedUser(db);
      const [hiddenOrg] = await db
        .insert(organizations)
        .values({ name: "Hidden org", ownerId: other.id, visibilityLevel: "owner" })
        .returning();
      const [visibleOrg] = await db
        .insert(organizations)
        .values({ name: "Visible org", ownerId: owner.id, visibilityLevel: "all" })
        .returning();
      if (!hiddenOrg || !visibleOrg) throw new Error("missing organizations");
      const [person] = await db
        .insert(persons)
        .values({
          name: "Visible person",
          ownerId: owner.id,
          orgId: hiddenOrg.id,
          visibilityLevel: "all",
        })
        .returning();
      const [lead] = await db
        .insert(leads)
        .values({
          title: "Existing",
          ownerId: owner.id,
          orgId: visibleOrg.id,
          visibilityLevel: "all",
        })
        .returning();
      if (!person || !lead) throw new Error("missing fixture");
      const result = await updateLead(
        db,
        session(owner.id),
        { leadId: lead.id, expectedUpdatedAt: lead.updatedAt.toISOString(), personId: person.id },
        signal(),
      );
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.id).toBe("E_CONTACT_001");
        expect(JSON.stringify(result.error)).not.toContain(hiddenOrg.id);
      }
      const [saved] = await db.select().from(leads).where(eq(leads.id, lead.id));
      expect(saved?.personId).toBeNull();
    });
  });
});
