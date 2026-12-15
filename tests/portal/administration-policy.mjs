import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import { createRequire } from 'node:module';
const { PGlite } = createRequire(import.meta.url)(process.env.PORTAL_TEST_PGLITE || '@electric-sql/pglite');

const db = new PGlite();
await db.exec(`create role authenticated; create role anon; create role service_role;
create schema auth; grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
create table auth.sessions(id uuid primary key,user_id uuid,aal text,not_after timestamptz);
create table auth.mfa_factors(user_id uuid,status text,factor_type text);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('session_id',current_setting('test.sid',true),'aal',current_setting('test.aal',true))$$;`);
const runDraft = async file => db.exec(await readFile(new URL('../../docs/phase2/'+file,import.meta.url),'utf8'));
await runDraft('10-core.sql');
await runDraft('40-administration.sql');
await runDraft('45-billing.sql');
const [owner,pro,client,entity,other,sidA,sidP,sidC,claim,expense] = Array.from({length:10},()=>crypto.randomUUID());
for (const [uid,name,kind,sid] of [[owner,'Owner','admin',sidA],[pro,'Preparer','professional',sidP],[client,'Client','client',sidC]]) {
  await db.query('insert into auth.users values($1,$2,now())',[uid,name+'@example.invalid']);
  await db.query("insert into auth.sessions values($1,$2,'aal2',null)",[sid,uid]);
  await db.query("insert into auth.mfa_factors values($1,'verified','totp')",[uid]);
  await db.query('insert into public.portal_profiles values($1,$2,$3,true)',[uid,name,kind]);
}
await db.query('insert into public.portal_entities values($1,$2),($3,$4)',[entity,'Synthetic A',other,'Synthetic B']);
await db.query("insert into public.portal_memberships values($1,$2,'admin'),($1,$3,'professional'),($1,$4,'client')",[entity,owner,pro,client]);
const termsA = crypto.randomUUID(), termsB = crypto.randomUUID();
await db.query(`insert into public.portal_billing_engagements
 (id,entity_id,plan,signed_reference,signed_on,starts_on,initial_cents,monthly_cents,tax_initial_cents,tax_monthly_cents,status,created_by)
 values ($1,$2,'Business Essential','QA-A','2020-01-01','2020-01-01',75000,79900,50000,19900,'active',$5),
 ($3,$4,'Business Private','QA-B','2020-01-01','2020-01-01',0,1000000,0,1000000,'active',$5)`,[termsA,entity,termsB,other,owner]);
await db.query(`insert into public.portal_billing_invoices
 (stripe_id,engagement_id,entity_id,currency,status,amount_due_cents,amount_remaining_cents,amount_paid_cents,refunded_cents,
 tax_paid_cents,accounting_paid_cents,tax_refunded_cents,accounting_refunded_cents,created_at,paid_at)
 values ('in_qa_paid',$1,$2,'usd','paid',79900,0,79900,900,29900,50000,900,0,'2026-12-01','2026-12-02'),
 ('in_qa_open',$1,$2,'usd','open',12000,9999,0,0,0,0,0,0,'2026-12-01',null),
 ('in_qa_other',$3,$4,'usd','paid',1000000,0,1000000,0,1000000,0,0,0,'2026-12-01','2026-12-02')`,[termsA,entity,termsB,other]);
async function session(uid,sid,aal='aal2') {
  await db.exec('reset role');
  for(const [k,v] of [['test.uid',uid],['test.sid',sid],['test.aal',aal]]) await db.query('select set_config($1,$2,false)',[k,v]);
  await db.exec('set role authenticated');
}
const write = (action,data,id=entity) => db.query('select public.portal_account_ops_write($1,$2,$3)',[id,action,data]);
const snapshot = async (id=entity) => (await db.query("select public.portal_account_ops_snapshot($1,'2026-12-01') value",[id])).rows[0].value;
const finance = async () => (await db.query("select public.portal_account_ops_finance($1,'2026-12-01') value",[entity])).rows[0].value;
await session(owner,sidA);
await write('rate',{professional:pro,cents:35000});
await write('settings',{onboarding:'Active',channel:'Campaign',campaign:'Synthetic launch'});
await write('cost',{id:expense,date:'2026-12-10',division:'accounting',cents:1000,reference:'EX-1'});
await session(pro,sidP);
assert.equal((await snapshot()).staff[0].rate,35000);
assert.equal((await snapshot()).costs,null);
await assert.rejects(finance());
await assert.rejects(snapshot(other));
await assert.rejects(write('cost',{id:expense,cents:1000}));
await write('submit',{id:claim,reference:'INV-1',period:'2026-12-01',division:'accounting',cents:35000,service:'Completed synthetic close'});
await assert.rejects(write('submit',{id:crypto.randomUUID(),reference:'INV-1',period:'2026-12-01',division:'accounting',cents:35000,service:'Duplicate'}));
await assert.rejects(write('review',{id:claim,state:'Approved'}));
await session(owner,sidA);
assert.equal((await finance())[0].contractor,0);
await write('review',{id:claim,state:'Approved'});
await write('review',{id:claim,state:'Paid'});
await assert.rejects(write('review',{id:claim,state:'Approved'}));
const rows=await finance(); assert.equal(rows.length,1);
const row=rows[0];
assert.deepEqual([row.tax,row.accounting,row.monthlyTax,row.monthlyAccounting,row.contractor,row.costs,row.outstanding],[29000,50000,19900,60000,35000,1000,9999]);
await session(client,sidC); await assert.rejects(snapshot());
await assert.rejects(db.query('select * from public.portal_contractor_claims'));
await session(owner,sidA,'aal1'); await assert.rejects(finance());
await db.exec('reset role');
await db.query('delete from auth.sessions where id=$1',[sidA]);
await session(owner,sidA); await assert.rejects(snapshot());
await db.exec('reset role');
assert.equal((await db.query("select count(*) n from portal_private.audit where action='accounting.review'")).rows[0].n,2);
console.log('PASS accounting role isolation, expense review, receipts, direct costs and audit entries');
await db.close();
