-- ============================================================
-- Lead writer, triage v5 and email v6: when all we have is their website.
--
-- Most companies Companies House gives us have no trigger: no role open,
-- no new director, no share allotment. For them the triage's best hook was
-- a description of their own services, rated 5 out of 5, and the email
-- opened by reading it back ("Managing the full lifecycle from survey to
-- installation is a lot to coordinate"). The critic marked every one
-- "reading my website back to me", and a rewrite could not fix the hook.
--
-- Triage: what their site says they do is strength 2 at most; a fact of
-- their own with a date, a number, a name or a page beyond the home page
-- lifts a hook.
-- Email: with such a hook, open on the moment in that work where things
-- pile up, said the way their trade would, and use one detail of theirs
-- to show you looked. Never size their work up for them; the linter now
-- refuses "is a lot to ..." as well. Safe to run again.
-- ============================================================

update public.prospect_prompt
   set updated_at = now(), note = 'lead writer: the triage (v5)',
       body = replace(body,
$o$Strength 5: specific, recent, and the work it implies is one we take off them. Strength 1: it would fit anyone.$o$,
$n$Strength 5: specific, recent, and the work it implies is one we take off them. Strength 1: it would fit anyone. What their site says they do (their services, their process, the sectors on their home page) is strength 2 at most however precisely it is worded: any firm like them says the same. A fact of their own with a date, a number, a name, or one found on a page beyond the home page (a case study, a job, a team page, a price list) is what lifts a hook to 3 and above.$n$)
 where key = 'lead_qualify' and body not like '%is strength 2 at most however precisely%';

update public.prospect_prompt
   set updated_at = now(), note = 'lead writer: the email (v6)',
       body = replace(body,
$o$and do not start with their company name.$o$,
$n$and do not start with their company name.
   If the hook is only what their site says they do (their services, their process, their sectors), do not open by describing it back to them, and never size it up for them ("is a lot to coordinate", "a long chain to manage"). Open on the moment in that work where things pile up, the way someone in their trade would put it ("Signage jobs seem to stall between the survey and the price."), and use one detail of theirs later to show you looked.$n$)
 where key = 'lead_email' and body not like '%Open on the moment in that work where things pile up%';
