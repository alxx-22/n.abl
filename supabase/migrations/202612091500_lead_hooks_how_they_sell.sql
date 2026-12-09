-- ============================================================
-- Lead writer, triage v6 and email v7: a software company's hook is how
-- it sells, and no email opens on a general claim about the trade.
--
-- On the morning of 9 December the triage took Earnflex's own product
-- feature (Arez turns job specs into invoice-ready quotes) as Earnflex's
-- problem, and the email told a software company its product does not do
-- the job. What a company's product does is its customers' problem; a
-- software company's own work is selling it: demos, trials, follow-ups.
--
-- Three emails in a row opened with the email prompt's own example shape
-- ("Signage jobs seem to stall between the survey and the price"):
-- "Media proposals ... usually stall at the custom scoping stage",
-- "Posting leads ... usually gets sticky", "Remedial work quotes usually
-- stall between the field survey and the final price". The example is
-- gone, the email opens on a detail of theirs, and the linter now refuses
-- that opener. Safe to run again.
-- ============================================================

update public.prospect_prompt
   set updated_at = now(), note = 'lead writer: the triage (v6)',
       body = replace(body,
$o$NOT a hook on its own: their sector;$o$,
$n$NOT a hook on its own: what their own product does for their customers (a software company's features are the problems its customers have, not problems it has; for a company that sells software, find the hook in how it sells: who it demos to, its trial, the roles it hires, the customers it names); their sector;$n$)
 where key = 'lead_qualify' and body not like '%features are the problems its customers have%';

update public.prospect_prompt
   set updated_at = now(), note = 'lead writer: the email (v7)',
       body = replace(body,
$o$Open on the moment in that work where things pile up, the way someone in their trade would put it ("Signage jobs seem to stall between the survey and the price."), and use one detail of theirs later to show you looked.$o$,
$n$Open on one detail of theirs that shows you looked (a sector they serve or demo to, a client type they name, something from a page beyond their home page), said plainly, then guess at the work it makes. Never open on a general claim about their trade ("X usually stalls between A and B", "X tends to get stuck at Y"): every AI email opens that way now. If they sell software, the work to guess at is how they sell it (demos, trials, follow-ups, the CRM), never a gap in their own product.$n$)
 where key = 'lead_email' and body not like '%Never open on a general claim about their trade%';
