-- REVIEW ONLY. Apply only after production MFA login and recovery are tested.
begin;
create policy "Require MFA for tax lead access" on public.tax_leads as restrictive for all to authenticated using ((select auth.jwt()->>'aal')='aal2') with check ((select auth.jwt()->>'aal')='aal2');
create policy "Require MFA for notes" on public.mission_control_notes as restrictive for all to authenticated using ((select auth.jwt()->>'aal')='aal2') with check ((select auth.jwt()->>'aal')='aal2');
create policy "Require MFA for campaigns" on public.marketing_campaigns as restrictive for all to authenticated using ((select auth.jwt()->>'aal')='aal2') with check ((select auth.jwt()->>'aal')='aal2');
create policy "Require MFA for engagements" on public.client_engagements as restrictive for all to authenticated using ((select auth.jwt()->>'aal')='aal2') with check ((select auth.jwt()->>'aal')='aal2');
-- Public active landing pages remain readable; authenticated mutations require MFA.
create policy "Require MFA for landing insert" on public.marketing_landing_pages as restrictive for insert to authenticated with check ((select auth.jwt()->>'aal')='aal2');
create policy "Require MFA for landing update" on public.marketing_landing_pages as restrictive for update to authenticated using ((select auth.jwt()->>'aal')='aal2') with check ((select auth.jwt()->>'aal')='aal2');
create policy "Require MFA for landing delete" on public.marketing_landing_pages as restrictive for delete to authenticated using ((select auth.jwt()->>'aal')='aal2');
commit;
-- Separately revoke direct public lead inserts after the production server endpoint is verified.
