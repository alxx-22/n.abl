# On the call: the deck and the calculator

Two pages for a shared screen, prepared in the CRM. Built 26 December 2026.
**Neither has been used on a real call yet.** Change them after the first three.

## Getting one ready

1. In the CRM, open the lead and press **Prepare a call**, or go to **Sales
   calls** and start one from nothing.
2. Pick a set (Sales process, Phones and bookings, Admin and finance, Marketing
   and leads), then tick or untick. **Add your own** for anything not on the list.
3. Put in what they told you, in their words, and any timings you would be happy
   to be held to. An empty timing shows no date.
4. **Open the deck** and **Calculator** each open in their own tab. Anything you
   change in the CRM shows in the deck straight away.

Calls are kept in the browser they were prepared in, not in the database.
Prepare one on the computer you will share from.

## Sharing it

- Share the tab, not the whole screen. The pages show only this prospect.
- Page Down, Page Up, the left and right arrows or a clicker move a slide at a
  time. On a slide with an animation, one press plays it through and stops on the
  finished picture (about five seconds). Press again to move on without waiting.
  F is full screen, and keeps the slide you are on.
- Scrolling plays the animations by hand: forward, back, or stop to talk over one.
- The price is hidden until **Show the price in the deck** is ticked.

## The calculator

The questions are in `../12-pricing/roi-worksheet.md`; this does the sums, for
the whole business rather than one task. It covers time, a hire they could put
off, paid help and subscriptions, with more sales and marketing (ad spend and
lead generation) as switches, both off to begin with.

The rules it keeps, all from the worksheet:

- **It opens empty.** Their numbers, not ours. The example is marked as one and
  never reaches a deck.
- **Nothing counts until "what's left after" is answered.** No job goes to nothing.
- **Hours that cover a hire are not counted twice**, and it says how much of the
  hire they really cover.
- **Profit, never turnover**, for new customers.
- **Rounded down**, and every part adds up to the total on the screen.
- **What if it only does half?** is a button. Use it before they ask.
- If it does not pay back in three years, it says so.

National Insurance and pension rates are for 2026/27, from GOV.UK. **Check them
every April**: `EMPLOYER` in `src/lib/roi.js`.

## Marketing services

The deck can include AI lead generation and Ads, watched daily. They are not on
the website, and `../01-positioning/README.md` gives the reason: no track record
yet. They are there for a prospect who asks. Their words say what the work is and
promise no results; keep it that way until there are some.

## Where it lives

`src/components/calls/` (the three screens and the service list),
`src/lib/salesCalls.js` (what a call holds, the sets), `src/lib/roi.js` (the sums).
Tests: `npm run test:roi`, `npm run test:calls`.
