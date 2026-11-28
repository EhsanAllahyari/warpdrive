import { eq, sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { organizations, persons } from "@/db/schema";
import { leads } from "@/db/schema/leads";
import { withTestDb } from "@/db/testing";
import { seedUser } from "@/db/testing/factories";
import { mergePersons } from "@/features/contacts/merge";
import { adminActor } from "@/features/contacts/mergeTestActors";
import type { LeadSession } from "./leadActions";
import { getLeadById } from "./leadRepo";
import { updateLead } from "./leadUpdate";

const signal = () => new AbortController().signal;
function session(userId: string): LeadSession {
  return {
    userId,
    isAdmin: true,
    isActive: true,
    sessionLive: true,
    visibilityGroupIds: [],
    managedUserIds: [],
    primaryVisibilityGroupId: null,
    flags: {},
  };
}

type Db = Parameters<Parameters<typeof withTestDb>[0]>[0];
async function fixture(db: Db, initiallyLinked: boolean) {
  const owner = await seedUser(db);
  const [org] = await db
    .insert(organizations)
    .values({ name: "Acme", ownerId: owner.id, visibilityLevel: "all" })
    .returning();
  if (!org) throw new Error("missing organization");
  const people = await db
    .insert(persons)
    .values([
      { name: "Survivor", ownerId: owner.id, orgId: org.id, visibilityLevel: "all" },
      { name: "Duplicate", ownerId: owner.id, orgId: org.id, visibilityLevel: "all" },
    ])
    .returning();
  if (!people[0] || !people[1]) throw new Error("missing people");
  const [lead] = await db
    .insert(leads)
    .values({
      title: "Existing",
      ownerId: owner.id,
      orgId: org.id,
      personId: initiallyLinked ? people[1].id : null,
      visibilityLevel: "all",
    })
    .returning();
  if (!lead) throw new Error("missing lead");
  return { owner, survivor: people[0], duplicate: people[1], lead };
}

it("person merge atomically repoints lead and advances its optimistic token", async () => {
  await withTestDb(async (db) => {
    const { owner, survivor, duplicate, lead } = await fixture(db, true);
    const future = new Date(Date.now() + 60000);
    await db.update(leads).set({ updatedAt: future }).where(eq(leads.id, lead.id));
    const result = await mergePersons(
      db,
      adminActor(owner.id),
      { survivorId: survivor.id, mergedId: duplicate.id, fieldChoices: {} },
      signal(),
    );
    expect(result.ok).toBe(true);
    const [saved] = await db.select().from(leads).where(eq(leads.id, lead.id));
    expect(saved?.personId).toBe(survivor.id);
    expect(saved!.updatedAt.getTime()).toBeGreaterThan(future.getTime());
    const [oldPerson] = await db.select().from(persons).where(eq(persons.id, duplicate.id));
    expect(oldPerson?.deletedAt).not.toBeNull();
    expect(await getLeadById(db, session(owner.id), lead.id, signal())).toMatchObject({
      personId: survivor.id,
      personName: "Survivor",
    });
    const stale = await updateLead(
      db,
      session(owner.id),
      { leadId: lead.id, expectedUpdatedAt: future.toISOString(), title: "stale" },
      signal(),
    );
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.id).toBe("E_LEAD_007");
  });
});

it("serializes concurrent merge and attachment without leaving a dangling person", async () => {
  await withTestDb(async (db) => {
    const { owner, survivor, duplicate, lead } = await fixture(db, false);
    let attach: ReturnType<typeof updateLead> | undefined;
    let merge: ReturnType<typeof mergePersons> | undefined;
    // Hold the target person's row, queue both real operations behind it, then release them.
    await db.transaction(async (blocker) => {
      await blocker.execute(sql`select id from persons where id = ${duplicate.id} for update`);
      attach = updateLead(
        db,
        session(owner.id),
        {
          leadId: lead.id,
          expectedUpdatedAt: lead.updatedAt.toISOString(),
          personId: duplicate.id,
        },
        signal(),
      );
      merge = mergePersons(
        db,
        adminActor(owner.id),
        { survivorId: survivor.id, mergedId: duplicate.id, fieldChoices: {} },
        signal(),
      );
      let waiting = 0;
      for (let tries = 0; tries < 100 && waiting < 2; tries++) {
        const result = await db.execute(
          sql`select count(*)::integer as count from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and wait_event_type = 'Lock'`,
        );
        waiting = Number(result.rows[0]?.count ?? 0);
        if (waiting < 2) await new Promise((resolve) => setTimeout(resolve, 20));
      }
      expect(waiting).toBeGreaterThanOrEqual(2);
    });
    if (!attach || !merge) throw new Error("operations did not start");
    const [attached, merged] = await Promise.all([attach, merge]);
    expect(merged.ok).toBe(true);
    const [saved] = await db.select().from(leads).where(eq(leads.id, lead.id));
    expect(saved?.personId).not.toBe(duplicate.id);
    if (attached.ok) expect(saved?.personId).toBe(survivor.id);
    else {
      expect(attached.error.id).toBe("E_CONTACT_001");
      expect(saved?.personId).toBeNull();
    }
  });
});
