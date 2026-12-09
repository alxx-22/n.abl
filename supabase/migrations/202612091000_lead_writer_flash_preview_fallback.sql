-- The email writer and its critic may also use Gemini 3 Flash preview on
-- their own key, after 3.5 and 3.6 and before 3.8 and 3.7.
--
-- Each Flash model allows 20 requests a day per key, and one lead costs the
-- writer's key four to eight of them (write, critique, revise, critique
-- again, and once more per dropped hook). The 3.8 and 3.7 rows time out on
-- the free tier, so in practice the writer had about 40 calls a day. The
-- qualifier already uses 3 Flash preview on the discovery key and its
-- answers have held up, so it is a sound fallback here. Safe to run again.
insert into public.outreach_model (role, model, priority, rpd, gap_ms, temperature, active, note, key_secret)
select m.role, 'gemini-3-flash-preview', 13, m.rpd, m.gap_ms, m.temperature, true,
       'Fallback after 3.5 and 3.6: its own daily allowance on this key.', m.key_secret
  from public.outreach_model m
 where m.role in ('lead_email', 'lead_critic') and m.model = 'gemini-3.5-flash'
on conflict (role, model) do nothing;
