// Runs the actual SQL drafts on a fresh in-memory PostgreSQL instance. The thin
// auth/storage fixture models the provider's tables and server-issued claims.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";

const require = createRequire(import.meta.url);
const {PGlite} = require(process.env.PORTAL_TEST_PGLITE || "@electric-sql/pglite");
const db = new PGlite();
const owner = randomUUID(), client = randomUUID(), staff = randomUUID(), visitor = randomUUID();
const sessions = new Map([owner,client,staff,visitor].map(id => [id, randomUUID()]));

async function query(sql, params = []) { return (await db.query(sql,params)).rows; }
async function login(id, aal="aal2", sid=sessions.get(id)) {
  await db.exec("reset role");
  // user_metadata is editable; add fake authority to every test subject.
  const claims = { sub:id, session_id:sid, aal, user_metadata:{role:"admin",user_id:owner} };
  await query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify(claims)]);
  await db.exec("set role authenticated");
}
async function vault(entity, action, id=null, data={}) {
  return (await query("select public.portal_vault_action($1,$2,$3,$4) as value",[entity,action,id,data]))[0].value;
}
async function context() { return (await query("select public.portal_context() as value"))[0].value; }
try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage; grant usage on schema auth,storage to authenticated;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create table auth.sessions(id uuid primary key,user_id uuid,aal text,not_after timestamptz);
    create table auth.mfa_factors(id uuid primary key default gen_random_uuid(), user_id uuid, status text,factor_type text);
    create function auth.jwt() returns jsonb language sql stable as $$select current_setting('request.jwt.claims',true)::jsonb$$;
    create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(bucket_id text,name text);
    alter table storage.objects enable row level security;
    alter table storage.buckets enable row level security;
    grant select,insert on storage.objects to authenticated;
    create policy unrelated_legacy on storage.objects for all to authenticated using(true) with check(true);`);
  for (const migration of ["10-core.sql","20-workflows.sql","30-vault.sql"]) {
    await db.exec(await readFile(new URL("../../docs/phase2/"+migration,import.meta.url),"utf8"));
  }
  for (const [id,email] of [[owner,"owner"],[client,"client"],[staff,"staff"],[visitor,"visitor"]]) {
    await query("insert into auth.users values($1,$2,now())",[id,email+"@unity.test"]);
    await query("insert into auth.sessions values($1,$2,'aal2',null)",[sessions.get(id),id]);
    await query("insert into auth.mfa_factors(user_id,status,factor_type) values($1,'verified','totp')",[id]);
  }
  await query("insert into public.portal_profiles values($1,'Test Owner','admin',true)",[owner]);
  await login(owner);
  const createEntity = async name => (await query("select public.portal_create_entity($1) id",[name]))[0].id;
  const a=await createEntity("Synthetic Orchard"), b=await createEntity("Synthetic River");
  for (const [email,role] of [["client","client"],["staff","professional"]]) {
    await query("select public.portal_prepare_invite($1,$2,$3,$4)",[a,email+"@unity.test","Synthetic "+email,role]);
  }
  await login(visitor);
  await query("select public.portal_accept_invites()");
  await assert.rejects(context());
  await assert.rejects(query("select public.portal_create_entity('Denied')"));

  for (const id of [staff,client]) {
    await login(id,"aal1");
    await assert.rejects(query("select public.portal_accept_invites()"));
    await login(id);
    await query("select public.portal_accept_invites()");
    const result=await context();
    assert.equal(result.entities.length,1); assert.equal(result.entities[0].id,a);
    assert.equal(result.kind,id===staff?"professional":"client");
  }
  await login(staff);
  const request=(await vault(a,"request",null,{title:"Synthetic P&L",category:"profit_and_loss",year:2026})).id;
  await login(client);
  await assert.rejects(vault(a,"request",null,{title:"Denied",category:"other",year:2026}));
  await assert.rejects(vault(b,"reserve",null,{name:"Synthetic.pdf",mime:"application/pdf",category:"other",size:10,year:2026}));
  const doc=(await vault(a,"reserve",null,{name:"Synthetic.pdf",mime:"application/pdf",category:"other",size:10,year:2026,requestId:request})).id;
  const list = async entity => (await query("select public.portal_vault_list($1,'documents',0) v",[entity]))[0].v;
  assert.equal((await list(a))[0].category,"profit_and_loss");
  await assert.rejects(query("select category from public.portal_documents where id=$1",[doc]));
  await assert.rejects(list(b));
  await assert.rejects(vault(a,"ticket",doc));
  await assert.rejects(query("update public.portal_documents set status='available' where id=$1",[doc]));
  await assert.rejects(query("insert into storage.objects values('unity-portal-vault','synthetic')"));
  await db.exec("reset role");
  await query("insert into storage.objects values('unity-portal-vault','synthetic')");
  await query("update public.portal_documents set status='available' where id=$1",[doc]);
  assert.equal((await query("select status from public.portal_work_items where id=$1",[request]))[0].status,"answered");

  await login(client);
  assert.equal((await query("select count(*) from storage.objects where bucket_id='unity-portal-vault'"))[0].count,0);
  await assert.rejects(vault(b,"ticket",doc));
  let ticket=(await vault(a,"ticket",doc)).ticket;
  const alternate = randomUUID();
  await db.exec("reset role");
  await query("insert into auth.sessions values($1,$2,'aal2',null)",[alternate,client]);
  await login(client,"aal2",alternate); await assert.rejects(vault(a,"redeem",ticket));
  await login(client,"aal1"); await assert.rejects(vault(a,"redeem",ticket));
  await db.exec("reset role");
  await query("update auth.mfa_factors set status='unverified' where user_id=$1",[client]);
  await login(client); await assert.rejects(vault(a,"redeem",ticket)); await assert.rejects(list(a));
  await db.exec("reset role");
  await query("update auth.mfa_factors set status='verified' where user_id=$1",[client]);
  await query("update auth.sessions set aal='aal1' where id=$1",[sessions.get(client)]);
  await login(client); await assert.rejects(vault(a,"redeem",ticket)); await assert.rejects(list(a));
  await db.exec("reset role");
  await query("update auth.sessions set aal='aal2' where id=$1",[sessions.get(client)]);
  await login(client); assert.equal((await vault(a,"redeem",ticket)).id,doc);
  await assert.rejects(vault(a,"redeem",ticket));
  ticket = (await vault(a,"ticket",doc)).ticket;
  await db.exec("reset role"); await query("update portal_private.vault_tickets set expires_at=now()-interval '1 second' where ticket=$1",[ticket]);
  await login(client); await assert.rejects(vault(a,"redeem",ticket));

  await login(staff);
  for (const category of ["tax_return","tax_planning_report","profit_and_loss","balance_sheet","cash_flow"]) {
    const draft = (await vault(a,"reserve",null,{name:"Synthetic draft.pdf",mime:"application/pdf",category,size:10,year:2026})).id;
    await db.exec("reset role");
    await query("update public.portal_documents set status='available' where id=$1",[draft]);
    await login(client);
    assert.ok(!(await list(a)).some(file=>file.id===draft));
    await assert.rejects(vault(a,"ticket",draft));
    await assert.rejects(query("select public.portal_report_publish($1,$2)",[a,draft]));
    await login(staff);
    assert.ok((await list(a)).some(file=>file.id===draft && file.requires_publication && !file.published));
    await vault(a,"ticket",draft);
    await query("select public.portal_report_publish($1,$2)",[a,draft]);
    await login(client);
    assert.ok((await list(a)).some(file=>file.id===draft && file.published));
    await vault(a,"ticket",draft);
    await login(staff);
  }
  const revokedTicket = (await vault(a,"ticket",doc)).ticket;
  await login(owner); await query("select public.portal_revoke($1,$2,null)",[a,staff]);
  await login(staff); await assert.rejects(vault(a,"redeem",revokedTicket));
  await assert.rejects(list(a));
  await login(client);
  ticket=(await vault(a,"ticket",doc)).ticket;
  await db.exec("reset role"); await query("update public.portal_profiles set active=false where user_id=$1",[client]);
  await login(client); await assert.rejects(vault(a,"redeem",ticket));
  await db.exec("reset role"); await query("update public.portal_profiles set active=true where user_id=$1",[client]);
  await query("update auth.sessions set not_after=now()-interval '1 second' where id=$1",[sessions.get(client)]);
  await login(client); await assert.rejects(vault(a,"redeem",ticket));
  await db.exec("reset role");
  await query("delete from auth.sessions where id=$1",[sessions.get(client)]);
  await login(client); await assert.rejects(vault(a,"redeem",ticket)); await assert.rejects(context());
  await login(client,"aal2",alternate);
  await assert.rejects(vault(a,"retention",doc,{retainUntil:"2020-01-01",hold:false}));
  await login(owner);
  await assert.rejects(vault(a,"dispose",doc)); // no retention deadline yet
  await vault(a,"retention",doc,{retainUntil:"2020-01-01",hold:true});
  await assert.rejects(vault(a,"dispose",doc));
  await vault(a,"retention",doc,{retainUntil:"2020-01-01",hold:false});
  assert.equal((await vault(a,"dispose",doc)).id,doc);
  await assert.rejects(vault(a,"ticket",doc));
  const audit=(await query("select public.portal_access_list($1) as v",[a]))[0].v.audit;
  for (const action of ["invitation.accepted","vault.view.documents","vault.reserve","vault.download.requested","vault.download.authorized","vault.dispose"])
    assert.ok(audit.some(entry => entry.action===action), "Missing audit action: "+action);
  console.log("Passed portal identity, MFA, invitation, assignment, RLS, direct storage, quarantine, tickets, expiry, revocation, retention and audit checks on synthetic PostgreSQL fixtures.");
} finally { await db.close(); }
