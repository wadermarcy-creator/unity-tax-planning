import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import Stripe from "stripe";
import { allocate, billingProjection, subscriptionState } from "../../lib/portal/stripe-projection.ts";
import { serviceLines } from "../../lib/portal/billing.ts";
import { parseSandboxEvent } from "../../lib/portal/stripe-signature.ts";

test("signed fees retain exact cadence, division and cent totals throughout refunds", () => {
  assert.deepEqual(
    serviceLines({
      initial_cents: 50000,
      tax_initial_cents: 50000,
      monthly_cents: 19900,
      tax_monthly_cents: 0,
    }),
    [
      { division: "tax", monthly: false, amount: 50000 },
      { division: "accounting", monthly: true, amount: 19900 },
    ],
  );
  assert.throws(() =>
    serviceLines({ initial_cents: 100, tax_initial_cents: 101, monthly_cents: 0, tax_monthly_cents: 0 }),
  );
  const paid = allocate(69900, 50000, 69900);
  assert.deepEqual(paid, { tax: 50000, accounting: 19900 });
  for (const refund of [0, 1, 2, 399, 69900]) {
    const reversed = allocate(refund, paid.tax, 69900);
    assert.equal(reversed.tax + reversed.accounting, refund);
    assert.ok(reversed.tax <= paid.tax && reversed.accounting <= paid.accounting);
  }
  assert.equal(subscriptionState("canceled"), "ended");
  assert.equal(subscriptionState("unpaid"), "past_due");
  assert.equal(subscriptionState("trialing"), "active");
  assert.equal(subscriptionState("incomplete"), "signed");
  assert.throws(() => subscriptionState("unexpected"));
});

test("webhooks authenticate the original bytes and accept only sandbox merchant events", () => {
  const sdk = new Stripe("sk_test_local_fixture_only");
  const secret = "whsec_synthetic_fixture_only";
  const valid = {
    id: "evt_synthetic",
    object: "event",
    livemode: false,
    data: { object: { id: "in_synthetic" } },
  };
  function fixture(obj) {
    const payload = JSON.stringify(obj);
    const header = sdk.webhooks.generateTestHeaderString({ payload, secret });
    return { payload: Buffer.from(payload), header };
  }
  const { payload, header } = fixture(valid);
  assert.equal(parseSandboxEvent(sdk, payload, header, secret).id, valid.id);
  assert.throws(() => parseSandboxEvent(sdk, Buffer.from(payload + " "), header, secret));
  assert.throws(() => parseSandboxEvent(sdk, payload, header, "whsec_wrong"));
  for (const obj of [
    { ...valid, livemode: true },
    { ...valid, account: "acct_unrelated" },
  ]) {
    const { payload, header } = fixture(obj);
    assert.throws(() => parseSandboxEvent(sdk, payload, header, secret));
  }
});

test("scoped signed terms, checkout retries, events, payment history and refunds", async () => {
  const db = await PGlite.create();
  const entity = crypto.randomUUID(),
    other = crypto.randomUUID(),
    user = crypto.randomUUID(),
    id = crypto.randomUUID();
  const signed = {
    id,
    plan: "Business Essential",
    reference: "SYNTHETIC-AGREEMENT",
    signed_on: "2025-01-01",
    starts_on: "2025-01-01",
    initial_cents: 50000,
    monthly_cents: 19900,
    tax_initial_cents: 50000,
    tax_monthly_cents: 0,
  };
  const action = async (type, values = {}, e = entity) =>
    (await db.query("select portal_billing_action($1,$2,$3) as result", [e, type, JSON.stringify(values)]))
      .rows[0].result;
  const role = async (r) => db.query("select set_config('test.role',$1,false)", [r]);
  const claim = async (e, t) =>
    (await db.query("select portal_webhook_claim($1,$2,$3) as result", [entity, e, t])).rows[0].result;
  const finish = (e, t, invoices, states) =>
    db.query("select portal_webhook_finish($1,$2,$3,$4,$5)", [
      entity,
      e,
      t,
      JSON.stringify(invoices),
      JSON.stringify(states),
    ]);
  try {
    await db.exec(`
      create role anon;create role authenticated;create role service_role;
      create schema auth;create schema portal_private;
      create function auth.uid() returns uuid language sql stable as $$select current_setting('test.user')::uuid$$;
      create table public.portal_entities(id uuid primary key);
      create table portal_private.audit(entity_id uuid,action text);
      create function portal_private.entity_role(e uuid) returns text language sql stable as $$
        select case when e=current_setting('test.entity')::uuid then current_setting('test.role') end
      $$;
      create function portal_private.take_limit(text,integer,integer) returns void language sql as $$select$$;
      create function portal_private.log_action(uuid,text,uuid) returns void language sql as $$select$$;
    `);
    await db.exec(await readFile(new URL("../../docs/phase2/45-billing.sql", import.meta.url), "utf8"));
    await db.query("insert into portal_entities values($1),($2)", [entity, other]);
    await db.query("select set_config('test.entity',$1,false),set_config('test.user',$2,false)", [
      entity,
      user,
    ]);
    await db.exec("set role authenticated");
    await role("professional");
    await assert.rejects(action("read"));
    await role("client");
    await assert.rejects(action("sign", signed));
    await assert.rejects(action("read", {}, other));
    await assert.rejects(db.query("select * from portal_billing_engagements"));
    await assert.rejects(claim("evt_fake", crypto.randomUUID()));
    await role("admin");
    await action("sign", signed);
    await action("sign", signed);
    assert.equal((await action("read")).terms.length, 1);
    await assert.rejects(action("sign", { ...signed, id: crypto.randomUUID() }));
    await assert.rejects(
      action("sign", {
        ...signed,
        id: crypto.randomUUID(),
        plan: "Standalone",
        monthly_cents: 0,
        tax_initial_cents: 50001,
      }),
    );
    const future = crypto.randomUUID();
    await action("sign", {
      ...signed,
      id: future,
      plan: "Standalone",
      monthly_cents: 0,
      starts_on: "2100-01-01",
    });
    await assert.rejects(action("checkout", { id: future }));
    const ownerLink = await action("copy_checkout", { id });
    await role("client");
    await assert.rejects(action("copy_checkout", { id }));
    assert.equal((await action("checkout", { id })).checkout_attempt, ownerLink.checkout_attempt);
    assert.deepEqual(await action("membership"), { plan: "Business Essential", status: "signed" });
    assert.equal((await action("read")).terms.find((t) => t.id === id).signed_reference, undefined);
    await db.exec("reset role");
    await db.exec("set role service_role");
    const token = crypto.randomUUID(),
      second = crypto.randomUUID();
    assert.equal(await claim("evt_one", token), "claimed");
    assert.equal(await claim("evt_two", second), "busy");
    await assert.rejects(finish("evt_one", second, [], []));
    const invoice = {
      stripe_id: "in_test",
      engagement_id: id,
      currency: "usd",
      status: "paid",
      amount_due_cents: 69900,
      amount_remaining_cents: 0,
      amount_paid_cents: 69900,
      refunded_cents: 0,
      tax_paid_cents: 50000,
      accounting_paid_cents: 19900,
      tax_refunded_cents: 0,
      accounting_refunded_cents: 0,
      created_at: "2025-01-01T00:00:00Z",
      paid_at: "2025-01-01T00:00:00Z",
    };
    const state = { engagement_id: id, subscription: "sub_test", status: "active" };
    await assert.rejects(finish("evt_one", token, [{ ...invoice, accounting_paid_cents: 19999 }], [state]));
    await finish("evt_one", token, [invoice], [state]);
    assert.equal(await claim("evt_one", crypto.randomUUID()), "done");
    assert.equal(await claim("evt_two", second), "claimed");
    await finish(
      "evt_two",
      second,
      [{ ...invoice, refunded_cents: 10, tax_refunded_cents: 7, accounting_refunded_cents: 3 }],
      [{ ...state, status: "past_due" }],
    );
    await db.exec("reset role");
    await db.exec("set role authenticated");
    const summary = await action("read");
    assert.equal(summary.invoices.length, 1);
    assert.equal(summary.invoices[0].refunded_cents, 10);
    assert.equal((await action("membership")).status, "past_due");
    await action("invoice", { id: invoice.stripe_id });
    await assert.rejects(action("invoice", { id: "in_missing" }));
  } finally {
    await db.close();
  }
});

test("Stripe resource snapshots reconcile partial refunds, renewal state and standalone fees", async () => {
  const metadata = { unity_entity: "E", unity_engagement: "G" };
  let kind = "subscription";
  let status = "active";
  let division = "tax";
  let customer = "cus_test";
  const sdk = {
    invoices: {
      retrieve: async () => ({
        id: "in_test",
        status: "paid",
        currency: "usd",
        livemode: false,
        customer,
        created: 1700000000,
        amount_due: 69900,
        amount_remaining: 0,
        amount_paid: 69900,
        status_transitions: { paid_at: 1700000000 },
        parent:
          kind === "subscription" ? { subscription_details: { subscription: "sub_test", metadata } } : null,
        metadata,
      }),
      listLineItems: () => [
        { amount: 50000, pricing: { price_details: { product: "p1" } } },
        { amount: 19900, pricing: { price_details: { product: "p2" } } },
      ],
    },
    products: {
      retrieve: async (id) => ({ metadata: { unity_division: id === "p1" ? division : "accounting" } }),
    },
    invoicePayments: {
      list: () => [{ amount_paid: 69900, payment: { type: "payment_intent", payment_intent: "pi_test" } }],
    },
    paymentIntents: { retrieve: async () => ({ latest_charge: "ch_test" }) },
    charges: {
      retrieve: async () => ({ livemode: false, customer, amount_refunded: 10000, amount_captured: 69900 }),
    },
    subscriptions: { retrieve: async (id) => ({ id, metadata, livemode: false, customer, status }) },
  };
  const read = () => billingProjection(sdk, "E", "cus_test", new Set(["in_test"]), new Set());
  let snapshot = await read();
  assert.equal(snapshot.invoices[0].refunded_cents, 10000);
  assert.equal(snapshot.invoices[0].tax_refunded_cents, 7153);
  assert.equal(snapshot.invoices[0].accounting_refunded_cents, 2847);
  assert.deepEqual(snapshot.states, [{ engagement_id: "G", subscription: "sub_test", status: "active" }]);
  status = "canceled";
  snapshot = await read();
  assert.equal(snapshot.states[0].status, "ended");
  kind = "payment";
  snapshot = await read();
  assert.deepEqual(snapshot.states, [{ engagement_id: "G", status: "ended" }]);
  division = "missing";
  await assert.rejects(read());
  customer = "cus_other";
  await assert.rejects(read());
});
