-- Firms under five staff are fine (11 December 2026).
--
-- Alex's answer to "should firms filing under 5 staff be emailed?": yes.
-- At that size the founder is the seller and does the admin, so the job
-- we would take off them is theirs. Until now:
--   * min_employees 5: a firm filing 1 to 4 staff was cautioned, the
--     caution capped the agents' score at 35, and the writer's floor is
--     36, so none of them was ever written to;
--   * refuse_below_employees 3: a firm filing 0 to 2 was refused before
--     the agents.
-- Now a firm filing 1 to 4 staff is neither cautioned nor capped. A firm
-- filing no employees at all (nobody on the payroll, directors included)
-- is still refused before the agents spend a call on it.
--
-- The lead_qualify prompt said "5 to 150 staff is the band"; it now says
-- up to 150, and that a firm of one to four is fine. The service
-- knowledge (scoring.md, who-we-sell-to.md) changes in
-- 202612112330_service_knowledge_1cefc339.sql, built from the repository.

update public.prospect_setting set value = '1'::jsonb
 where key = 'min_employees' and value = '5'::jsonb;
update public.prospect_setting set value = '1'::jsonb
 where key = 'refuse_below_employees' and value = '3'::jsonb;

update public.prospect_prompt set
  body = replace(replace(body,
    'has people selling (or is hiring them), 5 to 150 staff, and a director',
    'has people selling (or is hiring them), up to 150 staff, and a director'),
    '- size: 5 to 150 staff is the band. Filed headcount includes directors.',
    '- size: up to 150 staff is the band, and a firm of one to four is fine: there the founder is the seller. Filed headcount includes directors; only a filing of no employees at all is out.'),
  updated_at = now()
where key = 'lead_qualify' and body like '%- size: 5 to 150 staff is the band.%';
