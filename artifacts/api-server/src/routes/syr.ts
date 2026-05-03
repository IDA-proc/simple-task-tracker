import { Router } from "express";
import { db } from "@workspace/db";
import {
  syrPrsTable,
  syrBudgetLinesTable,
  syrSuppliersTable,
  syrLocationsTable,
  syrChangelogTable,
  syrUsersTable,
  syrSettingsTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "../lib/logger";
import { sendSignatureNotifications, type SignatureNotifyPayload } from "../lib/email";

const router: Router = Router();

// ─── GET full state ───────────────────────────────────────────────────────────
router.get("/syr/state", async (req, res): Promise<void> => {
  const [prsRows, blRows, supRows, locRows, clRows, userRows, settingRows] =
    await Promise.all([
      db.select().from(syrPrsTable).orderBy(syrPrsTable.createdAt),
      db.select().from(syrBudgetLinesTable).orderBy(syrBudgetLinesTable.id),
      db.select().from(syrSuppliersTable),
      db.select().from(syrLocationsTable),
      db.select().from(syrChangelogTable).orderBy(syrChangelogTable.createdAt),
      db.select().from(syrUsersTable),
      db.select().from(syrSettingsTable),
    ]);

  const settings: Record<string, unknown> = {};
  for (const row of settingRows) {
    settings[row.key] = row.value;
  }

  res.json({
    prs: prsRows.map((r) => ({ ...(r.data as object), id: r.id })),
    budgetLines: blRows.map((r) => r.data),
    suppliers: supRows.map((r) => ({ ...(r.data as object), id: r.id })),
    locations: locRows.map((r) => ({ ...(r.data as object), id: r.id })),
    changelog: clRows
      .map((r) => ({ ...(r.data as object), id: r.id }))
      .reverse(),
    users: userRows.map((r) => ({ ...(r.data as object), id: r.id })),
    settings,
    seeded: userRows.length > 0,
  });
});

// ─── Seed initial data (idempotent) ──────────────────────────────────────────
router.post("/syr/seed", async (req, res): Promise<void> => {
  const { prs, budgetLines, suppliers, locations, users, settings } = req.body as {
    prs: Array<{ id: string; [k: string]: unknown }>;
    budgetLines: Array<Record<string, unknown>>;
    suppliers: Array<{ id: string; [k: string]: unknown }>;
    locations: Array<{ id: string; [k: string]: unknown }>;
    users: Array<{ id: string; [k: string]: unknown }>;
    settings: Record<string, unknown>;
  };

  await Promise.all([
    ...(prs || []).map(({ id, ...data }) =>
      db
        .insert(syrPrsTable)
        .values({ id, data })
        .onConflictDoNothing()
    ),
    ...(budgetLines || []).map((data) =>
      db
        .insert(syrBudgetLinesTable)
        .values({
          donor: data.donor as string,
          code: data.code as string,
          data,
        })
        .onConflictDoNothing()
    ),
    ...(suppliers || []).map(({ id, ...data }) =>
      db
        .insert(syrSuppliersTable)
        .values({ id: id as string, data: { id, ...data } })
        .onConflictDoNothing()
    ),
    ...(locations || []).map(({ id, ...data }) =>
      db
        .insert(syrLocationsTable)
        .values({ id: id as string, data: { id, ...data } })
        .onConflictDoNothing()
    ),
    ...(users || []).map(({ id, ...data }) =>
      db
        .insert(syrUsersTable)
        .values({ id: id as string, data: { id, ...data } })
        .onConflictDoNothing()
    ),
    ...Object.entries(settings || {}).map(([key, value]) =>
      db
        .insert(syrSettingsTable)
        .values({ key, value })
        .onConflictDoNothing()
    ),
  ]);

  req.log.info("Database seeded with initial data");
  res.status(201).json({ ok: true });
});

// ─── Reset all data ───────────────────────────────────────────────────────────
router.post("/syr/reset", async (req, res): Promise<void> => {
  const { prs, budgetLines, suppliers, locations, users, settings } = req.body as {
    prs: Array<{ id: string; [k: string]: unknown }>;
    budgetLines: Array<Record<string, unknown>>;
    suppliers: Array<{ id: string; [k: string]: unknown }>;
    locations: Array<{ id: string; [k: string]: unknown }>;
    users: Array<{ id: string; [k: string]: unknown }>;
    settings: Record<string, unknown>;
  };

  await Promise.all([
    db.delete(syrPrsTable),
    db.delete(syrBudgetLinesTable),
    db.delete(syrSuppliersTable),
    db.delete(syrLocationsTable),
    db.delete(syrChangelogTable),
    db.delete(syrUsersTable),
    db.delete(syrSettingsTable),
  ]);

  await Promise.all([
    ...(prs || []).map(({ id, ...data }) =>
      db.insert(syrPrsTable).values({ id, data: { id, ...data } })
    ),
    ...(budgetLines || []).map((data) =>
      db.insert(syrBudgetLinesTable).values({
        donor: data.donor as string,
        code: data.code as string,
        data,
      })
    ),
    ...(suppliers || []).map(({ id, ...data }) =>
      db.insert(syrSuppliersTable).values({ id: id as string, data: { id, ...data } })
    ),
    ...(locations || []).map(({ id, ...data }) =>
      db.insert(syrLocationsTable).values({ id: id as string, data: { id, ...data } })
    ),
    ...(users || []).map(({ id, ...data }) =>
      db.insert(syrUsersTable).values({ id: id as string, data: { id, ...data } })
    ),
    ...Object.entries(settings || {}).map(([key, value]) =>
      db.insert(syrSettingsTable).values({ key, value })
    ),
  ]);

  req.log.info("All data reset to initial state");
  res.json({ ok: true });
});

// ─── PRs ─────────────────────────────────────────────────────────────────────
router.post("/syr/prs", async (req, res): Promise<void> => {
  const pr = req.body as { id: string; [k: string]: unknown };
  if (!pr.id) { res.status(400).json({ error: "id required" }); return; }
  const { id, ...rest } = pr;
  await db.insert(syrPrsTable).values({ id, data: { id, ...rest } }).onConflictDoNothing();
  res.status(201).json({ ok: true });
});

router.patch("/syr/prs/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const [existing] = await db.select().from(syrPrsTable).where(eq(syrPrsTable.id, raw));
  if (!existing) { res.status(404).json({ error: "PR not found" }); return; }
  const merged = { ...(existing.data as object), ...req.body, id: raw };
  await db.update(syrPrsTable).set({ data: merged, updatedAt: new Date() }).where(eq(syrPrsTable.id, raw));
  res.json({ ok: true });
});

// ─── Budget Lines ─────────────────────────────────────────────────────────────
router.post("/syr/budget-lines", async (req, res): Promise<void> => {
  const line = req.body as { donor: string; code: string; [k: string]: unknown };
  if (!line.donor || !line.code) { res.status(400).json({ error: "donor and code required" }); return; }
  await db.insert(syrBudgetLinesTable).values({ donor: line.donor, code: line.code, data: line }).onConflictDoNothing();
  res.status(201).json({ ok: true });
});

router.patch("/syr/budget-lines", async (req, res): Promise<void> => {
  const { donor, code, ...updates } = req.body as { donor: string; code: string; [k: string]: unknown };
  if (!donor || !code) { res.status(400).json({ error: "donor and code required" }); return; }
  const [existing] = await db
    .select()
    .from(syrBudgetLinesTable)
    .where(and(eq(syrBudgetLinesTable.donor, donor), eq(syrBudgetLinesTable.code, code)));
  if (!existing) { res.status(404).json({ error: "Budget line not found" }); return; }
  const merged = { ...(existing.data as object), ...updates };
  await db.update(syrBudgetLinesTable).set({ data: merged }).where(eq(syrBudgetLinesTable.id, existing.id));
  res.json({ ok: true });
});

router.delete("/syr/budget-lines", async (req, res): Promise<void> => {
  const donor = req.query.donor as string;
  const code  = req.query.code  as string;
  if (!donor || !code) { res.status(400).json({ error: "donor and code query params required" }); return; }
  await db.delete(syrBudgetLinesTable).where(
    and(eq(syrBudgetLinesTable.donor, donor), eq(syrBudgetLinesTable.code, code))
  );
  res.json({ ok: true });
});

// ─── Suppliers ────────────────────────────────────────────────────────────────
router.post("/syr/suppliers", async (req, res): Promise<void> => {
  const s = req.body as { id: string; [k: string]: unknown };
  if (!s.id) { res.status(400).json({ error: "id required" }); return; }
  const { id, ...rest } = s;
  await db.insert(syrSuppliersTable).values({ id, data: { id, ...rest } }).onConflictDoNothing();
  res.status(201).json({ ok: true });
});

router.patch("/syr/suppliers/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const [existing] = await db.select().from(syrSuppliersTable).where(eq(syrSuppliersTable.id, raw));
  if (!existing) { res.status(404).json({ error: "Supplier not found" }); return; }
  const merged = { ...(existing.data as object), ...req.body, id: raw };
  await db.update(syrSuppliersTable).set({ data: merged }).where(eq(syrSuppliersTable.id, raw));
  res.json({ ok: true });
});

// ─── Locations ────────────────────────────────────────────────────────────────
router.post("/syr/locations", async (req, res): Promise<void> => {
  const l = req.body as { id: string; [k: string]: unknown };
  if (!l.id) { res.status(400).json({ error: "id required" }); return; }
  const { id, ...rest } = l;
  await db.insert(syrLocationsTable).values({ id, data: { id, ...rest } }).onConflictDoNothing();
  res.status(201).json({ ok: true });
});

router.patch("/syr/locations/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const [existing] = await db.select().from(syrLocationsTable).where(eq(syrLocationsTable.id, raw));
  if (!existing) { res.status(404).json({ error: "Location not found" }); return; }
  const merged = { ...(existing.data as object), ...req.body, id: raw };
  await db.update(syrLocationsTable).set({ data: merged }).where(eq(syrLocationsTable.id, raw));
  res.json({ ok: true });
});

// ─── Changelog ────────────────────────────────────────────────────────────────
router.post("/syr/changelog", async (req, res): Promise<void> => {
  const entry = req.body as { id: string; [k: string]: unknown };
  if (!entry.id) { res.status(400).json({ error: "id required" }); return; }
  const { id, ...rest } = entry;
  await db.insert(syrChangelogTable).values({ id, data: { id, ...rest } });
  res.status(201).json({ ok: true });
});

// ─── Users ────────────────────────────────────────────────────────────────────
router.post("/syr/users", async (req, res): Promise<void> => {
  const u = req.body as { id: string; [k: string]: unknown };
  if (!u.id) { res.status(400).json({ error: "id required" }); return; }
  const { id, ...rest } = u;
  await db.insert(syrUsersTable).values({ id, data: { id, ...rest } }).onConflictDoNothing();
  res.status(201).json({ ok: true });
});

router.patch("/syr/users/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const [existing] = await db.select().from(syrUsersTable).where(eq(syrUsersTable.id, raw));
  if (!existing) { res.status(404).json({ error: "User not found" }); return; }
  const merged = { ...(existing.data as object), ...req.body, id: raw };
  await db.update(syrUsersTable).set({ data: merged }).where(eq(syrUsersTable.id, raw));
  res.json({ ok: true });
});

// ─── Auth ─────────────────────────────────────────────────────────────────────
router.post("/syr/auth/login", async (req, res): Promise<void> => {
  const { username, password } = req.body as { username: string; password: string };
  if (!username || !password) { res.status(400).json({ error: "username and password required" }); return; }
  const rows = await db.select().from(syrUsersTable);
  const found = rows
    .map((r) => r.data as { id: string; username: string; password: string; active: boolean })
    .find((u) => u.username === username && u.password === password && u.active);
  if (!found) { res.status(401).json({ error: "Invalid credentials" }); return; }
  res.json(found);
});

// ─── Settings ─────────────────────────────────────────────────────────────────
router.get("/syr/settings/:key", async (req, res): Promise<void> => {
  const key = Array.isArray(req.params.key) ? req.params.key[0] : req.params.key;
  const [row] = await db.select().from(syrSettingsTable).where(eq(syrSettingsTable.key, key));
  if (!row) { res.status(404).json({ error: "Setting not found" }); return; }
  res.json({ key, value: row.value });
});

router.put("/syr/settings/:key", async (req, res): Promise<void> => {
  const key = Array.isArray(req.params.key) ? req.params.key[0] : req.params.key;
  const { value } = req.body as { value: unknown };
  if (value === undefined) { res.status(400).json({ error: "value required" }); return; }
  await db
    .insert(syrSettingsTable)
    .values({ key, value })
    .onConflictDoUpdate({ target: syrSettingsTable.key, set: { value } });
  res.json({ ok: true });
});

// ─── Email Notifications ───────────────────────────────────────────────────────
router.post("/syr/notify/signatures", async (req, res): Promise<void> => {
  const payload = req.body as SignatureNotifyPayload;

  if (!payload.to?.length || !payload.prId) {
    res.status(400).json({ error: "to and prId are required" });
    return;
  }

  // Filter out recipients without a real email address
  const validTo = payload.to.filter(r => r.email && r.email.includes("@"));
  if (validTo.length === 0) {
    req.log.warn({ prId: payload.prId }, "No valid email recipients — notification skipped");
    res.json({ ok: true, skipped: true });
    return;
  }

  // Send async — don't block the response
  sendSignatureNotifications({ ...payload, to: validTo }).catch(err => {
    logger.error({ err, prId: payload.prId }, "Background email send failed");
  });

  res.json({ ok: true });
});

export default router;
