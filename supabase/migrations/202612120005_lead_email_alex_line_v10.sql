-- Email v10: the line about Alex as two plain sentences.
--
-- Under v9 nearly every email carried the same line, copied from the
-- prompt's own example, with the job hung off it after a colon:
--   "I spent two years building AI tools for the sales teams at HPE, and
--    now I do the same for smaller firms: getting those bespoke proposal
--    drafts written up."
-- Alex (11 December): the line about him has to sound less like AI, and
-- should say two years building AI for enterprise.
--
-- So:
--   * WHO ALEX IS: AI for HPE's enterprise sales teams, then out on his
--     own doing the same for smaller firms.
--   * Part 4: who he is and the one job are two sentences of their own,
--     never joined by a colon or a dash. Three ways a person says the
--     HPE line are given to choose from, and two ways to say the job.
--   * The three STANDARD examples follow that; the first no longer
--     teaches the colon.
--   * The critic: the job hung off the line about him after a colon is
--     at most 3 for "human". lintEmail flags it as well.
--
-- Each replace() is a no-op once applied, and the update only runs on a
-- body that still has the v9 part 4, so running this twice is harmless.

update public.prospect_prompt set body =
  replace(replace(replace(replace(replace(replace(replace(body,
    $a$he spent the last two years at Hewlett Packard Enterprise (HPE) building AI tools for its sales teams, and he now does the same for smaller firms, on his own. Nothing else.$a$,
    $a$he spent the last two years at Hewlett Packard Enterprise (HPE) building AI for its enterprise sales teams, and has now gone out on his own to do the same for smaller firms. Nothing else.$a$),
    $b$4. Who Alex is, and the one job: say the two years at HPE once, in passing, the way he would say it across a table to someone who asked what he does ("I spent two years building AI tools for the sales teams at HPE"), then the one job he would take off them, taken from THE ANGLE and said in their words ("the call notes written up and filed after each call"), so a reply has somewhere to go. Say it your own way for this email: never copy the examples' sentences. It is background, not a credential: one clause about HPE, then their job.$b$,
    $b$4. Who Alex is, and the one job, as two short sentences of their own. Never join them with a colon or a dash, and never hang the job off the end of the line about him ("and now I do the same for smaller firms: getting those proposals written up" reads as a template).
   First who he is, once, the way he would say it across a table to someone who asked what he does. Ways a person says it; take the one that suits this email and make it yours, never two stitched together: "For context, I spent the last two years at HPE building AI for their enterprise sales teams." / "Bit of background: two years at HPE building AI for the enterprise sales side, and now I work with smaller firms." / "Before going out on my own I spent two years building AI for HPE's sales teams."
   Then the one job he would take off them, from THE ANGLE, in their words and as a thing, not a category ("the write-up after each demo", not "admin"), so a reply has somewhere to go: "Here I'd start with the write-up after each demo." / "The proposal first draft is the bit I'd take off you." It is background, not a credential: one sentence about HPE, one about their job.$b$),
    $c$I ask because I spent two years building AI tools for HPE's sales teams, and now I take that job off smaller ones: the call notes and deal updates, written up and filed after each call.$c$,
    $c$I ask because the call notes and deal updates are what I'd take off you. For context, I spent the last two years at HPE building AI for their enterprise sales teams.$c$),
    $d$Bit of background: I spent two years at HPE building AI tools for its sales teams, and I do that for smaller firms now. Having those figures ready before the review is where I'd start.$d$,
    $d$Bit of background: two years at HPE building AI for the enterprise sales side, and now I work with smaller firms. Having those figures ready before the review is where I'd start.$d$),
    $e$I spent two years building AI tools for sales teams at HPE. Here I'd have the notes drafted from the call and filed in Bullhorn before the next one.$e$,
    $e$Before going out on my own I spent two years building AI for HPE's sales teams. Here I'd have the notes drafted from the call and filed in Bullhorn before the next one.$e$),
    $f$Never reuse their words, openers, questions, subjects or the way they say who Alex is; write this company's own.$f$,
    $f$Never reuse their words, openers, questions or subjects; write this company's own. The line about Alex may take one of the ways in part 4.$f$),
    $g$one plain mention of the two years at HPE, said differently each time, then the one job Alex would take off them in their words;$g$,
    $g$one plain sentence about the two years at HPE, then a sentence of its own for the one job Alex would take off them, in their words;$g$),
  updated_at = now()
where key = 'lead_email'
  and body like '%4. Who Alex is, and the one job: say the two years at HPE once, in passing%';

update public.prospect_prompt set body =
  replace(replace(body,
    $h$Who Alex is, the only facts an email may use about him: he spent two years at HPE building AI tools for its sales teams, and now does the same for smaller firms.$h$,
    $h$Who Alex is, the only facts an email may use about him: he spent two years at HPE building AI for its enterprise sales teams, and has now gone out on his own to do the same for smaller firms.$h$),
    $i$One plain mention of the two years at HPE, then the one job Alex would take off them, is expected, so a reply has somewhere to go.$i$,
    $i$One plain mention of the two years at HPE, then the one job Alex would take off them, is expected, so a reply has somewhere to go. The job hung off the line about him after a colon ("...and now I do the same for smaller firms: getting those drafts written") reads as a template: at most 3.$i$),
  updated_at = now()
where key = 'lead_critic'
  and body not like '%reads as a template: at most 3%';
