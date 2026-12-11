-- The lead writer wakes twice as often (11 December 2026).
--
-- On the Live models the writer is no longer stopped by a daily cap but
-- by its own clock: one wake has 135 seconds, a Live call takes 5 to 20
-- seconds, and a lead takes five calls (qualify, write, critique, revise,
-- critique). The first wake on Live (23:29) finished one lead's critique,
-- qualified two and wrote one. A second wake, at minutes 1, 6, 11 and so
-- on between the existing 4, 9, 14..., doubles that. Both claim drafts
-- with FOR UPDATE SKIP LOCKED and a claim timeout (lead_writer_next), so
-- two wakes never take the same lead.
--
-- Also: the critic's first model (3.8 Live Extended Thinking) moves from
-- medium thinking to low. Probed on 11 December on the same draft: 17 s
-- at low with a sharp critique, 48 s at medium after four sentences of
-- spoken filler; the first live wake timed out on it.

update public.outreach_model
   set thinking = 'low',
       note = 'Live: no daily cap. Low thinking: a critique took 17 s at low, 48 s at medium with filler (probe, 11 Dec).'
 where role = 'lead_critic' and model = 'gemini-3.8-live-extended-thinking' and thinking = 'medium';

-- The same call as the first wake's: the cron secret is read from the
-- vault inside the job, never written here.
do $$
declare v_cmd text;
begin
  if to_regclass('cron.job') is null then return; end if;
  execute $q$select command from cron.job
               where jobname = 'lead-writer' and not exists (select 1 from cron.job where jobname = 'lead-writer-2')$q$ into v_cmd;
  if v_cmd is not null then
    perform cron.schedule('lead-writer-2', '1-59/5 * * * *', v_cmd);
  end if;
end
$$;
