import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

// This fixture is called only by browser-smoke-seed after its loopback-only admission.
const id = (suffix) => `00000000-0000-4000-8000-000000000${suffix}`;
const fixture = {
  admin: id("7a1"),
  regular: id("7a2"),
  permission: id("7a3"),
  organization: id("7a4"),
  otherOrganization: id("7a5"),
  person: id("7a6"),
  otherPerson: id("7a7"),
  deletedPerson: id("7a8"),
  ambiguousA: id("7a9"),
  ambiguousB: id("7aa"),
  desktopLead: id("7ab"),
  mobileLead: id("7ac"),
  regularLead: id("7ad"),
  adminEmail: "lead-person-admin@example.invalid",
  regularEmail: "lead-person-regular@example.invalid",
  organizationName: "CI Person Linking Organization",
  personName: "CI Casey Engineer",
  personEmail: "casey@example.invalid",
};

export async function seedLeadPersonAttachBrowserFixture(client, password, flagKeys) {
  const flags = JSON.stringify(
    Object.fromEntries(flagKeys.map((key) => [key, key === "deal.edit_any"])),
  );
  await client.query("INSERT INTO permission_sets(id,name,flags) VALUES($1,$2,$3)", [
    fixture.permission,
    "CI lead selector editor",
    flags,
  ]);
  for (const [idValue, email, name, isAdmin] of [
    [fixture.admin, fixture.adminEmail, "CI Lead Selector Admin", true],
    [fixture.regular, fixture.regularEmail, "CI Lead Selector Editor", false],
  ]) {
    await client.query(
      "INSERT INTO users(id,email,name,is_admin,permission_set_id) VALUES($1,$2,$3,$4,$5)",
      [idValue, email, name, isAdmin, fixture.permission],
    );
    await client.query(
      "INSERT INTO auth_users(id,email,name,email_verified) VALUES($1,$2,$3,true)",
      [idValue, email, name],
    );
    await client.query(
      "INSERT INTO auth_accounts(user_id,account_id,provider_id,password) VALUES($1,$2,'credential',$3)",
      [idValue, idValue, password],
    );
  }
  for (const [idValue, name] of [
    [fixture.organization, fixture.organizationName],
    [fixture.otherOrganization, "CI Other Organization"],
  ]) {
    await client.query(
      "INSERT INTO organizations(id,name,owner_id,visibility_level) VALUES($1,$2,$3,'all')",
      [idValue, name, fixture.admin],
    );
  }
  for (const [idValue, name, email, orgId, deleted] of [
    [fixture.person, fixture.personName, fixture.personEmail, fixture.organization, false],
    [
      fixture.otherPerson,
      "CI Other Organization Person",
      "other@example.invalid",
      fixture.otherOrganization,
      false,
    ],
    [
      fixture.deletedPerson,
      "CI Deleted Person",
      "deleted@example.invalid",
      fixture.organization,
      true,
    ],
    [
      fixture.ambiguousA,
      "CI Ambiguous Person",
      "duplicate@example.invalid",
      fixture.organization,
      false,
    ],
    [
      fixture.ambiguousB,
      "CI Ambiguous Person",
      "duplicate@example.invalid",
      fixture.organization,
      false,
    ],
  ]) {
    await client.query(
      "INSERT INTO persons(id,name,primary_email,org_id,owner_id,visibility_level,deleted_at) VALUES($1,$2,$3,$4,$5,'all',CASE WHEN $6 THEN now() ELSE NULL END)",
      [idValue, name, email, orgId, fixture.admin, deleted],
    );
  }
  for (const [idValue, title] of [
    [fixture.desktopLead, "CI Desktop person association"],
    [fixture.mobileLead, "CI Mobile person association"],
    [fixture.regularLead, "CI Regular person association"],
  ]) {
    await client.query(
      "INSERT INTO leads(id,title,org_id,owner_id,visibility_level) VALUES($1,$2,$3,$4,'all')",
      [idValue, title, fixture.organization, fixture.admin],
    );
  }
}

async function capture(page, name) {
  const directory = new URL(`../test-results/browser-smoke/${name}/`, import.meta.url);
  mkdirSync(directory, { recursive: true });
  await page.screenshot({
    path: fileURLToPath(new URL("selected.png", directory)),
    animations: "disabled",
    fullPage: true,
  });
}

export async function runLeadPersonAttachBrowserSmoke({ journey, signIn, catalog }) {
  const copy = catalog("src/features/leads/messages/leads.en.json");
  for (const [name, leadId, viewport, touch] of [
    ["lead-person-attach-desktop", fixture.desktopLead, { width: 1280, height: 900 }, false],
    ["lead-person-attach-mobile", fixture.mobileLead, { width: 390, height: 844 }, true],
  ]) {
    await journey(
      name,
      "en",
      async (page) => {
        await signIn(page, fixture.adminEmail);
        await page.goto(`/leads/${leadId}`);
        const section = page.getByRole("region", { name: copy.attachExistingPerson, exact: true });
        const select = section.getByLabel(copy.selectExistingPerson, { exact: true });
        await select.locator(`option[value="${fixture.person}"]`).waitFor({ state: "attached" });
        const labels = await select.locator("option").allTextContents();
        assert.ok(labels.some((label) => label.includes(fixture.personName)));
        for (const excluded of [
          "CI Other Organization Person",
          "CI Deleted Person",
          "CI Ambiguous Person",
        ]) {
          assert.equal(
            labels.some((label) => label.includes(excluded)),
            false,
            `${excluded} must not be selectable`,
          );
        }
        await section.getByText(copy.attachPersonAmbiguous, { exact: true }).waitFor();
        await select.selectOption(fixture.person);
        await section
          .getByText(
            `Link ${fixture.personName} — ${fixture.personEmail} at ${fixture.organizationName} to this lead?`,
            { exact: true },
          )
          .waitFor();
        const bounds = await section.boundingBox();
        assert.ok(
          bounds && bounds.x >= 0 && bounds.x + bounds.width <= viewport.width,
          "Selector must fit the viewport",
        );
        await capture(page, name);
        await section.getByRole("button", { name: copy.attachPerson, exact: true }).click();
        await section.waitFor({ state: "hidden" });
        const link = page.getByRole("link", { name: fixture.personName, exact: true });
        await link.waitFor();
        assert.equal(await link.getAttribute("href"), `/contacts/people/${fixture.person}`);
        await page.reload();
        await page.getByRole("link", { name: fixture.personName, exact: true }).waitFor();
        assert.equal(
          await page.getByRole("region", { name: copy.attachExistingPerson, exact: true }).count(),
          0,
        );
      },
      viewport,
      touch,
    );
  }
  await journey("lead-person-attach-non-admin", "en", async (page) => {
    await signIn(page, fixture.regularEmail);
    await page.goto(`/leads/${fixture.regularLead}`);
    await page
      .getByRole("heading", { name: "CI Regular person association", exact: true })
      .waitFor();
    assert.equal(
      await page.getByRole("region", { name: copy.attachExistingPerson, exact: true }).count(),
      0,
    );
    await page.getByText(fixture.organizationName, { exact: true }).first().waitFor();
  });
}
