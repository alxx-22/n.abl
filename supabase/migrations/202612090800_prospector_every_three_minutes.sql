-- The prospector wakes every three minutes, not five.
--
-- UK-wide searches by SIC code mostly return one-person companies, so about
-- one company in fifty becomes a lead worth writing to. Waking more often
-- gets more companies through research in a night without raising any daily
-- model limit: each wake still does one batch, and the agents' own daily
-- caps in outreach_model still apply.
--
-- Already set this way on the live project; this records it so a rebuild
-- matches. Safe to run again.
do $$
declare v_id bigint;
begin
  if to_regclass('cron.job') is null then return; end if;
  execute $q$select jobid from cron.job where jobname = 'lead-prospector'$q$ into v_id;
  if v_id is not null then
    perform cron.alter_job(job_id := v_id, schedule := '*/3 * * * *');
  end if;
end
$$;
