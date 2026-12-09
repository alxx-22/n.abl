-- ============================================================
-- Lead writer email prompt, v5: two of the four example emails replaced.
--
-- The v4 examples "notes after six" and "the assure report" were drawn
-- from two real leads in tonight's run (a two-director recruiter on
-- Vincere, an eight-person MSP selling "measurable assurance"). When the
-- writer then wrote to those same companies it lifted the example's lines
-- ("is a big promise to keep every month"), and the critic marked the
-- borrowed claim untrue. The replacements are about situations no lead
-- in the run shares. The shape each one shows is kept: a fact from their
-- own advert or promise, then the work it makes. Safe to run again.
-- ============================================================

update public.prospect_prompt
   set updated_at = now(), note = 'lead writer: the email (v5)',
       body = replace(replace(body,
$old1$subject: notes after six
Hi {first_name},

600-odd placements and two names on the register. That's a lot of Vincere to keep current between calls.

My guess is the notes get done in a batch at the end of the day, when they get done, and the next call starts from memory.

Is that roughly it, or have you found a way round it?$old1$,
$new1$subject: the resourcer advert
Hi {first_name},

Your resourcer advert says they'll "own the long-list" for the finance desk.

I'd guess the long-list was never the slow part. It's writing up each call and chasing the next one that slips.

Who does the write-ups now?$new1$),
$old2$subject: the assure report
Hi {first_name},

"Measurable assurance" is a big promise for a team of eight to keep every month.

At most MSPs that size the report behind it is someone senior pasting from three consoles into a template before the client review.

Who ends up building yours?$old2$,
$new2$subject: qbr decks
Hi {first_name},

A quarterly review for every managed client is a good line in a tender.

At a lot of MSPs the deck behind each one is somebody pulling ticket and SLA figures out of the PSA the week before.

Who builds yours at the moment?$new2$)
 where key = 'lead_email' and body like '%subject: notes after six%';
