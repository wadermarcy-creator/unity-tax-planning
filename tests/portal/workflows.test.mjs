import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");

// The identity helper is a synthetic assignment fixture for isolated workflow
// tests. Portal identity, real Supabase Auth and Storage have separate checks.
test("entity-scoped workflow lifecycle and financial source checks", async () => {
  const db = await PGlite.create();
  const entity = "10000000-0000-4000-8000-000000000001";
  const other = "10000000-0000-4000-8000-000000000002";
  const professional = "20000000-0000-4000-8000-000000000001";
  const client = "20000000-0000-4000-8000-000000000002";
  const item = "30000000-0000-4000-8000-000000000001";
  const doc = "40000000-0000-4000-8000-000000000001";
  const response = "50000000-0000-4000-8000-000000000001";
  const foreign = "40000000-0000-4000-8000-000000000002";
  const tax = crypto.randomUUID(),
    priorTax = crypto.randomUUID(),
    otherTax = crypto.randomUUID();
  const approveSavings = (e, document, period, cents, basis = "Page 3, implemented strategy") =>
    db.query("select portal_realized_savings_approve($1,$2,$3,$4,$5)", [e, document, period, cents, basis]);
  const taxCenter = async (e) =>
    (await db.query("select portal_work_snapshot($1,0,array['tax_strategy']) as v", [e])).rows[0].v
      .realized_savings;
  const actor = async (id) => {
    await db.query("select set_config('test.viewer',$1,false)", [id]);
  };
  const snap = async (e) => (await db.query("select portal_work_snapshot($1) as v", [e])).rows[0].v;
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create schema portal_private;
      grant usage on schema auth,portal_private to authenticated;
      create function auth.uid() returns uuid language sql stable as $$select current_setting('test.viewer',true)::uuid$$;
      create table public.portal_entities(id uuid primary key,name text not null);
      create table public.portal_memberships(entity_id uuid,user_id uuid,role text);
      create function portal_private.entity_role(e uuid) returns text language sql stable security definer set search_path='' as $$
        select role from public.portal_memberships where entity_id=e and user_id=auth.uid()
      $$;
      create function portal_private.take_limit(text,integer,integer) returns void language sql as $$select$$;
      create function portal_private.log_action(uuid,text,uuid) returns void language sql as $$select$$;
      create table public.portal_documents(entity_id uuid,id uuid primary key,category text,status text,display_name text default 'Synthetic statement',tax_year integer default 2025);
      create function portal_private.vault_can_share(e uuid,d uuid) returns boolean language sql stable security definer set search_path='' as $$
        select exists(select 1 from public.portal_documents where entity_id=e and id=d and status='available')
      $$;
    `);
    await db.exec(await readFile(new URL("../../docs/phase2/20-workflows.sql", import.meta.url), "utf8"));
    await db.query("insert into portal_entities values ($1,'Example A'),($2,'Example B')", [entity, other]);
    await db.query("insert into portal_memberships values ($1,$2,'professional'),($1,$3,'client')", [
      entity,
      professional,
      client,
    ]);
    await db.query(
      "insert into portal_documents values($1,$2,'profit_and_loss','available'),($3,$4,'receipt','available')",
      [entity, doc, other, foreign],
    );
    await db.query(
      `insert into portal_documents(entity_id,id,category,status,tax_year)
      values($1,$2,'tax_planning_report','available',2025),($1,$3,'tax_planning_report','available',2024),
            ($4,$5,'tax_planning_report','available',2025)`,
      [entity, tax, priorTax, other, otherTax],
    );
    await db.exec("set role authenticated");
    await actor(professional);
    await db.query(
      "select portal_work_create($1,'question','Example question','A synthetic request',current_date,null,$2)",
      [entity, item],
    );
    assert.equal((await snap(entity)).items[0].id, item);
    assert.equal((await db.query("select * from portal_staff_workload()")).rows.length, 1);
    await assert.rejects(snap(other));
    await assert.rejects(db.exec("select * from portal_work_items"));
    const tx = [
      {
        transaction_date: "2026-01-01",
        merchant: "Example",
        amount_cents: 503,
        account_last4: "0001",
        question: "Which category?",
        proposed_category: "",
        reference: "x1",
      },
    ];
    const imported = async (rows) =>
      (await db.query("select portal_transactions_import($1,$2::jsonb) as n", [entity, JSON.stringify(rows)]))
        .rows[0].n;
    assert.equal(await imported([...tx, ...tx]), 1);
    assert.equal(await imported(tx), 0);
    const invalid = [
      { ...tx[0], reference: "x2" },
      { ...tx[0], account_last4: "12345" },
    ];
    await assert.rejects(imported(invalid));
    assert.equal((await snap(entity)).total, 2);
    await db.query("select portal_financial_approve($1,'2025-01-01',$2,10000,4000,6000)", [entity, doc]);
    assert.equal((await snap(entity)).reports[0].net_cents, 6000);
    await assert.rejects(
      db.query("select portal_financial_approve($1,'2025-02-01',$2,5,3,2)", [entity, foreign]),
    );
    assert.deepEqual(await taxCenter(entity), []);
    await assert.rejects(approveSavings(entity, tax, "2025-12-31", 66000)); // unpublished
    await db.query("select portal_report_publish($1,$2)", [entity, tax]);
    await db.query("select portal_report_publish($1,$2)", [entity, priorTax]);
    await assert.rejects(approveSavings(entity, doc, "2025-12-31", 66000)); // financial statement
    await assert.rejects(approveSavings(entity, otherTax, "2025-12-31", 66000));
    await assert.rejects(approveSavings(other, tax, "2025-12-31", 66000));
    await assert.rejects(approveSavings(entity, tax, "2024-12-31", 66000));
    await assert.rejects(approveSavings(entity, tax, "2025-12-31", -1));
    await assert.rejects(approveSavings(entity, tax, "2025-12-31", 66000, " "));
    await approveSavings(entity, tax, "2025-06-30", 66000);
    await approveSavings(entity, tax, "2025-12-31", 78000);
    await assert.rejects(approveSavings(entity, tax, "2025-06-30", 66000));
    await approveSavings(entity, priorTax, "2024-12-31", 20000);
    assert.deepEqual((await snap(entity)).realized_savings, []); // returned only in the Tax Center
    await actor(client);
    const displayed = await taxCenter(entity);
    assert.deepEqual(
      displayed.map((s) => [s.tax_year, s.amount_cents]),
      [
        [2025, 78000],
        [2024, 20000],
      ],
    );
    assert.equal(displayed[0].source_note, "Page 3, implemented strategy");
    assert.equal(displayed[0].document_id, tax);
    await assert.rejects(db.exec("select * from portal_realized_savings"));
    await assert.rejects(approveSavings(entity, tax, "2025-12-31", 900000));
    await assert.rejects(taxCenter(other));
    assert.equal((await snap(entity)).unread, 2);
    assert.equal((await db.query("select * from portal_staff_workload()")).rows.length, 0);
    await assert.rejects(
      db.query("select portal_transactions_import($1,$2::jsonb)", [entity, JSON.stringify(tx)]),
    );
    await assert.rejects(
      db.query("select portal_financial_approve($1,'2025-02-01',$2,5,3,2)", [entity, doc]),
    );
    const read = async () =>
      (await db.query("select portal_work_history($1,$2) as v", [entity, item])).rows[0].v;
    assert.equal((await read()).entries.length, 0);
    assert.equal((await snap(entity)).unread, 1);
    const reply = async (part) =>
      db.query("select portal_work_reply($1,$2::jsonb)", [
        entity,
        JSON.stringify([{ id: response, item_id: item, body: "Synthetic response", ...part }]),
      ]);
    await assert.rejects(reply({ status: "resolved" }));
    await assert.rejects(reply({ document_id: foreign }));
    await reply({ document_id: doc });
    await reply({ document_id: doc });
    const history = await read();
    assert.equal(history.entries.length, 1);
    assert.equal(history.item.status, "answered");
    await actor(professional);
    assert.equal((await snap(entity)).unread, 1);
    await db.query("select portal_work_reply($1,$2::jsonb)", [
      entity,
      JSON.stringify([
        { id: crypto.randomUUID(), item_id: item, body: "Reviewed the example", status: "resolved" },
      ]),
    ]);
    await actor(client);
    await assert.rejects(reply({ id: crypto.randomUUID() }));
    await db.exec("reset role");
    await db.query("update portal_documents set status='deleted' where id in ($1,$2)", [doc, tax]);
    await db.query("delete from portal_report_approvals where entity_id=$1 and document_id=$2", [
      entity,
      priorTax,
    ]);
    await db.exec("set role authenticated");
    assert.equal((await snap(entity)).reports.length, 0);
    assert.deepEqual(await taxCenter(entity), []);
  } finally {
    await db.close();
  }
});
