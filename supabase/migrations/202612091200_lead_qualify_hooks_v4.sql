-- ============================================================
-- Lead writer triage prompt, v4: hooks that are not one template.
--
-- The v3 triage gave two examples of a strong hook, and both were real
-- leads in tonight's run (600+ placements and two directors; "measurable
-- assurance" from a firm of eight). Every small firm after that got the
-- same hook, output weighed against headcount, and every email opened
-- "X is a lot for a team of N". The examples are now invented, that shape
-- is named as the one to avoid, and a home-page headline read back is no
-- longer a hook. The linter (guards.mjs) now refuses the shape as well.
-- Safe to run again.
-- ============================================================

update public.prospect_prompt
   set updated_at = now(), note = 'lead writer: the triage (v4)',
       body = replace(replace(body,
$old1$The strongest hooks often join two facts that together imply strain: a lot of output for a small team (600+ placements and two directors on the register), a promise that needs recurring work with nobody hired to do it ("measurable assurance" from a firm of eight), a selling role open for weeks. The observation must be something only someone who looked at them would say: the exact role they are hiring and how long it has been open, a promise in their own words that implies recurring work ("measurable assurance", "a named service manager and an agreed SLA"), the customers or sectors they name, the tool in their site's code, a date on the register.$old1$,
$new1$Two facts that together imply strain can make a strong hook: a selling role open for weeks while the founder still runs the demos; a recurring report promised to every client with nobody hired to build it ("a quarterly review for every managed client"). Do not weigh their output against their headcount ("a lot for a team of eight", "two directors doing all that"): it was used on every small firm and reads as a template. The observation must be something only someone who looked at them would say: the exact role they are hiring and how long it has been open, a promise in their own words that implies recurring work, a client sector, case study or service on a page beyond the home page, the tool in their site's code, a date on the register.$new1$),
$old2$NOT a hook on its own: their sector; a compliment; their size; their product names read back to them;$old2$,
$new2$NOT a hook on its own: their sector; a compliment; their size, or their size set against how much they do; their home-page headline or tagline read back to them; their product names read back to them;$new2$)
 where key = 'lead_qualify' and body like '%600+ placements and two directors%';
