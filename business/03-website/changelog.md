# Website changelog

What has changed on the public site, newest first. Commit hashes are from this
repository, so any entry can be read in full with `git show <hash>`.

## 2026-12-28 · The counting figures, fixed on iPhone

On an iPhone the spare digits of each counting figure ran up over the page, and
the founder's results had their tops cut off. Two Safari habits, neither visible
in Chrome: it drops a CSS mask while something moves behind it, and it rounds each
line's height down, so a strip of fifteen digits landed 9px too high. The strips
are now properly clipped, and land by their own end (`styles/count.css`). Checked
in WebKit, Safari's engine; `e2e-motion` forces both habits so they cannot return.

## 2026-12-26 · www is the address, demo links open, missing pages say so

- **www.nabl.agency** is now the address the site gives for itself: canonical tags,
  sitemap, share card, structured data, portal links, emails and signature. The
  bare domain sends page loads there (`toWww` in `worker/index.ts`), without the
  endless loop a plain redirect gives anyone who had visited www before. How it
  fits together, and the Cloudflare settings: `seo-and-metadata.md`, "One address".
- **Demo links open in a browser.** `/demo/*` showed "Nothing here" to every person
  who opened one. Cloudflare answered a browser's page loads without asking the
  Worker; page addresses now go to it first (`run_worker_first` in
  `wrangler.jsonc`). `check-worker-routes` missed it because `fetch` cannot send
  the header a browser does; it uses `node:http` now.
- **A page that does not exist answers 404**, still with the site's own page. It
  used to answer 200, as did `/.env` and the like.

## 2026-12-26 · The sales deck's animations follow the scroll

They looped on their own clock and restarted between steps. Now a slide with an
animation holds still while the scroll plays it, and a click plays it through and
rests on the finished picture (`components/calls/ScrollScene.jsx`). The five-step
line and the payback chart draw as their slides arrive. Nothing is cut at the edge
of its box, the light is dimmed behind each animation, and the slides use more of a
large screen. `e2e-calls` checks all of it.

## 2026-12-26 · The figures count up

The amber square draws the line over each product's figure, the digits count up
and stop, and one pass of light goes through the number before its words arrive.
The founder's four figures do the same, one after another
(`components/ui/Count.jsx`, `styles/count.css`). Their size has not changed.
`e2e-motion` checks that every figure stops on its own number.

## 2026-12-26 · No purple

"AI" in the headline is in ice with a glint of cream; the violet it was first drawn
in never went live. In the background light (`ground/engine.js`), ember and ice now
pass through cream where they cross. They used to mix to a dusty mauve, mostly on
phones.

## 2026-12-26 · Quieter figures, words that come and go, a new order on phones

- **Product figures (`sections/Products.jsx`, `products.css`):** no box, icon,
  gradient or capitals. A thin line, the number a size above the words, one
  sentence and the source. How a figure was worked out opens from the source.
- **Arriving and leaving (`products/words.js`):** each chunk of a product's words
  comes in as it is reached and goes as it is left, either way up the page. The
  figure rolls in like a counter. Nothing moves with reduced motion.
- **Order on a phone:** each product is now its name, then the animation, then
  the figure and the list; the animation used to come first. Who builds it shows
  the proof before the bio, and Other services the list before its button. The
  order on a wide screen has not changed.

## 2026-12-26 · The headline leans on "AI" and "you"

The light moved from "can" to the two words the line sets against each other.
"AI" is in the headline's own type, lit in ice; "you" is in the serif, in the warm
light. The words have not changed.

## 2026-12-26 · "Sales process", not "sales team"

Many of the businesses n.abl wants have nobody called sales: the owner sells
among everything else. The hero, product labels, How we work, the footer, the
page titles and descriptions, and the site assistant now talk about *your sales
process* and *how you sell*, to small businesses rather than start-up sales
teams. The founder's record is unchanged, because those were sales teams.

## 2026-12-26 · A new headline, the leaf, and an opening in three beats

- **Headline (`sections/Hero.jsx`):** "AI keeps changing. So can you.", with a
  line under it, "Last year, this was out of reach." They replace "Close deals,
  not tabs." The small line above and the paragraph changed later the
  same day (the entry above).
- **Logo (`ui/index.jsx`, `public/brand/leaf.svg`, `favicon.svg`):** a leaf with
  the amber dot bottom right, before the wordmark, on the site, the portal and
  the CRM. The social card, emails and reels are not regenerated yet.
- **Opening (`components/Opening.jsx`, `home.css`, `ground/engine.js`):** the dot,
  three leaves turning out of it and folding into the logo, which moves to the
  nav; the light blooms out from where it stood; then the page, line by line.
  About two seconds to the headline. Once per visit; skipped with reduced
  motion and for links to a section; a scroll ends it. On a slow connection it
  carries on from the prerendered page rather than starting again.
- **Phone:** the headline is sized so its first line fits on one line.

## 2026-12-07 · Who builds it: plainer proof

- **Proof cards (`sections/About.jsx`):** "$11.8m new revenue, driven by an
  agentic AI CRM"; "+60% portfolio revenue growth, year on year, on the most
  valuable services in the portfolio, driven by AI-managed sales incentives
  and coaching"; "560 hrs saved"; and "2 yrs enterprise experience, building
  AI solutions for sales teams in enterprise businesses" in place of the
  awards card. The two innovation awards move into the bio paragraph, which
  phones show too. The assistant's knowledge matches.

## 2026-12-07 · Who builds it moves up, in a prospect's words; silk-lit product panels; smoother scrolling

- **Who builds it (`sections/About.jsx`, `Home.jsx`):** the founder band now
  sits straight after the products, above "Five steps to live", so who would
  build it comes before how. The proof is written for a prospect, with no
  internal names: "$11.8m new revenue, driven by the agentic AI CRM Alex
  built"; "+60% services sales, year on year, from AI-managed sales incentives
  and coaching"; "560 hrs saved, combined, across a sales team of 90 people";
  two innovation awards. No tool, programme or award titles; HPE is named only
  as where the figures come from (the bio, and "Proof, from enterprise sales at
  HPE"). The assistant's knowledge says the same and is told not to use HPE's
  internal names.
- **The product animations' panels (`film.css`):** no espresso. The
  panels were espresso glass with a cream outline and the trio line along
  the top, which read brown and muddy over the lit ground and let the light
  wash out small text. They are now silk-lit neutral charcoal at 0.96: no
  outline, a cream light from above, ember and ice glowing up from the
  bottom corners, an amber halo. The cards inside lose their outline too;
  chips, documents and pills are neutral rather than espresso. Chosen from
  eight trial looks ("Silk"); tried at 0.86 first, which let the brightest
  ice wash out the CRM and back-office text. Documents and sheets are as
  dark.
- **Smooth scrolling (`components/SmoothScroll.jsx`):** on the homepage, other
  services and the legal pages, a mouse wheel now glides rather than stepping
  100 px at a time, so everything tied to the scroll moves smoothly with it.
  Mouse and trackpad only; phones keep their own scrolling; off with reduced
  motion; paused while a modal is open; anything that scrolls on its own (the
  assistant's messages) keeps the wheel. Lenis 1.3.27, MIT.

## 2026-12-05 · An assistant that answers in seconds; strikes through the middle; a calmer phone scroll

- **Assistant speed (`worker/index.ts`):** live answers took 17 to 62 seconds.
  Timed against the API, Gemini 3.6, 3.7 and 3.8 Flash took each request and
  never answered on the free tier, and the Worker waited 15 seconds on each.
  The writer is now 3.5 Flash then the Flash-Lites; a slow model gets 4 seconds
  before the next starts alongside it; one 10-second budget covers the Gemini
  attempt, so the worst wait is about 16 seconds and the usual 2 to 5. Replies
  carry a Server-Timing header (stage and milliseconds only). The writer no
  longer says "no" to a tool the knowledge does not mention, never mentions
  "the reference", and em dashes are taken out of replies.
- **Strikes (`home.css`, `products.css`, `tokens.css`):** a touch more orange
  (`--strike-400`), and drawn by the browser's own line-through on a
  transparent copy of the words, so they cross the middle of the letters in
  Safari too (it ignores the font's metric overrides, and the old lines sat on
  the baseline on an iPhone). 1 px on the product lists.
- **Phones (`products/stage.js`):** no fold into the amber square and no trail
  down the left edge; each product's card rises into place and stays.
- **Copy:** the CRM figure reads "the average company loses to bad data."
- **Privacy notice:** the assistant section now says Google and Groq process
  messages as our processors, do not use them to train models, and that Google
  keeps them for a limited time to detect misuse; the transfer line points at
  each provider's safeguards. Last updated 5 December 2026.

## 2026-12-05 · Figures, not quotes; "deals" in a serif; a new assistant behind a new icon (on `sales-reframe`)

- **Each product leads with a published figure (`products/data.js`,
  `Products.jsx`, `products.css`):** in place of the customer's sentence, a
  number in ember, a short line and its source. Six are from Salesforce's *State
  of Sales*, 7th edition (2026), read in the original (pages in the data file's
  comment); the voice receptionist's is Maple's merchant-reported 33% of calls
  missed at peak (a vendor's figure, labelled as such); the chat's is the HBR
  2011 lead-response finding, widely quoted but not read in the original, which
  is paywalled. None is n.abl's own.
- **"deals" in Instrument Serif Italic** (`public/fonts`, OFL, self-hosted),
  still in the warm light. Brand guidelines 5.1 records the one exception.
- **The assistant answers in two steps (`worker/index.ts`):** a small model
  (Gemini Flash-Lite) picks the knowledge sections a question needs, then Gemini
  3.8 Flash with thinking on (falling back through the older Flashes as each
  day's free allowance runs out) writes from only those. Every number in a reply
  must be in the knowledge or the visitor's words, or the reply is rewritten
  once, then replaced with an offer of the call. Groq stays as the fallback. The
  live assistant had been failing on Groq's per-minute limit after a few quick
  questions, and answering broadly. `npm run test:assistant` checks the whole
  path against scripted replies. It needs a `GEMINI_API_KEY` Worker secret;
  until then it runs on Groq. The privacy notice now names Google (Gemini API)
  as the processor, with Groq as a backup.
- **The assistant's launcher (`AssistantMark.jsx`, `components.css`):** a speech
  bubble in the site's line with the amber full stop inside. The favicon tile and
  the pulsing ice dot are gone; the full stop blinks like a cursor while an answer
  is written.

## 2026-12-05 · Half the words: "deals" lit, and every section cut to the point (on `sales-reframe`)

- **"deals" in the headline (`Hero.jsx`, `home.css` .hero__em):** Regular weight
  against the Thin around it, in the warm light (ember into amber into cream)
  clipped to the letters, with a slow sweep of light through it and a soft bloom.
  Still with reduced motion.
- **The product chapters (`products/data.js`, `Products.jsx`):** each is now the
  customer's sentence, one line on what it does, and three outcomes of a few words.
  The "Use it for" lists are gone; the animation beside each shows the rest. On a
  laptop the chapters keep their height, so the animations keep their pace.
- **Everything else cut to one line where it can be:** How we work ("You bring
  the problem. We handle the rest.", steps of five to nine words), the cases (each
  line one short sentence), pricing ("Pay once to build. Monthly to run it.",
  four points a tier), other services, contact, and the founder ribbon's
  proof lines (his bio's first sentence unchanged).
- The words a visitor reads on the homepage roughly halve.

## 2026-12-05 · A copy review of the homepage: sharper, plainer, no stock phrases (on `sales-reframe`)

Every line a visitor reads was checked, except the founder ribbon, and rewritten
where it was vague, repeated or borrowed.

- **The headline** is the whole offer in four words, *Close deals, not tabs*: a
  turn on "close", the reps closing deals while the AI handles the tabs of admin,
  CRM and reports around them. It replaces *AI, built into your business*, which
  could have been any agency's; the brand line stays in the footer and on the
  social card. The paragraph under it says what we do and where, in two short
  sentences: *We build AI into your sales team. It takes on the admin, the
  follow-ups and the reporting, so your people spend their day selling.*
- **One stock phrase, eight times:** "built around you / your business / how you
  work" is down to the CRM's "set up for how your team sells". The hero and the
  footer no longer repeat the same two-part tagline; the hero note says what the
  price is ("Fixed price to build. Looked after every month.").
- **Banned and corporate words gone:** "solution" (twice in pricing), "monthly
  partnership", and the footer's *Innovation · Automation · Optimisation*.
- **Clichés gone:** "a second pair of ears", "slips through the cracks",
  "set-and-forget", "finding their feet", "in the loop".
- **Hedges gone:** "What this can look like" is now *What we build, sales first*;
  "AI can probably take it on" is "usually".
- **Vague nouns made specific:** Document AI picks out "the names, amounts and
  dates" rather than "what matters".
- **Product labels say who it's for** ("For sales teams", "For hospitality"),
  instead of repeating the product's name above it. "Useful for" is "Use it for".
- **Section titles say the thing:** *Five steps to live, then we run it*, *Three
  jobs, start to finish*, *A fixed price to build, a monthly fee to run it*.
- **The contact line says the limit:** we'll tell you what AI can take off your
  team, "and what it can't".
- The one em dash on the page, in the cases' note, is gone.

## 2026-12-05 · Sales teams first: the agentic CRM, a deeper blue, lighter glass and who you'll work with (on `sales-reframe`)

- **Who the site is for (`sections/Hero.jsx`, `index.html`, `pages/Home.jsx`,
  `assistant-knowledge.md`):** the sales teams of small B2B start-ups, in
  software and in services, first; hospitality second, with the voice
  receptionist and the booking platform. The hero, the page title and
  description, the structured data, the footer, the contact line, How we
  work's second step, Other services and the assistant all say so.
- **The products, in a new order (`products/data.js`):** Sales co-pilot,
  Agentic CRM, Back-office agent, then Voice receptionist (now named for
  hospitality), Chat and messaging, Document AI, Knowledge assistant and
  Built for you. The co-pilot now writes the notes and follow-up after the
  call; the back-office agent runs the admin around the deals.
- **The agentic CRM, new (`film/cards.js` crm, `styles/film.css` THE AGENTIC
  CRM):** a chapter and an animation of its own. A call ends; the agent logs it
  against the deal, carries the deal across to Proposal with its next step,
  finds one that has gone quiet, drafts the follow-up and waits for approval.
- **The cases (`sections/Examples.jsx`):** the co-pilot, the CRM and the
  back-office agent, all still marked illustrative.
- **A deeper blue (`styles/tokens.css` and every place the old hex was written
  out):** ice 400 `#7CCBFF` to `#3AA8FF`, ice 300 `#A9DCFF` to `#5CB8FF`. The old
  blue read as washed out, as text and in the light. Still 7.6:1 and 9.1:1 on
  the ground.
- **No flat espresso (`ground/story.js`, `global.css`, `components.css`,
  `home.css`, `film.css`):** the silk now runs under the aurora from How we work
  to the close; the cards, the featured price, the footer and the animations'
  panels are lighter glass, so the light shows through them. The animations'
  main button matches the site's one-colour main button.
- **Who builds it: the founder ribbon (`sections/About.jsx`, `home.css` THE
  FOUNDER RIBBON):** its own glass band between the cases and the price, where
  "can they deliver?" is asked, under "Sales tooling, proven in enterprise". Alex
  as founder, a mathematics graduate with two years' experience building AI tools
  for enterprise sales teams at Hewlett Packard Enterprise, and what he is
  building there now; then the proof,
  all from his CV and LinkedIn. HPE is named only where he works and on the
  Attach Wizard result: USD 11.8m in
  additional services revenue from Attach Wizard, priority services upsell up 60%
  year on year from the 1% Club, 256 hours saved in one quarter, and three awards.
  Nothing names n.abl's own internal tools. On a phone it is about a screen tall:
  the figures two by two, a line each. The assistant knows the same facts, and
  that none of them is n.abl client work.
- **The products' copy:** each chapter now leads with what the team gets (the
  co-pilot puts the answer in front of the rep while there is time to use it;
  the CRM's agents do the updating so the reps don't have to), within the house
  voice: no superlatives, no invented figures.
- Brand guidelines 3.1 and 10.0.

## 2026-12-04 · A steady hero on phones, and a one-colour main button (on `hero-steady`)

- **The hero on touch screens (`sections/Hero.jsx`):** the title, words and
  buttons drifted at a quarter of the scroll. On a phone the browser scrolls the
  page itself and the script's offset landed a frame behind, so the hero shook
  on the first scroll, the glass buttons worst of all as they re-blurred what
  was behind them. The drift is now off wherever there is no hover or the
  pointer is coarse; on a laptop it is unchanged.
- **The main button (`styles/global.css`, BUTTONS and THE RING):** the ember,
  amber and ice glowing inside the glass are gone. It is the second button's
  clear pill, marked out by an amber hairline and a faint amber halo, with a
  bold label; under the pointer its ring and glow are amber only. Ask a
  question keeps the three-colour ring. Brand guidelines 6.1 and 10.0.

## 2026-12-02 · Dark silk in place of the smoke (on `dark-silk`)

- **The ground behind the opening and the products (`components/ground/engine.js`,
  `ground/story.js`):** the soft blurred light ("wisps", read as warm smoke) is
  replaced by dark silk. The eight glows keep their places, sizes and colours;
  they now fall on long diagonal folds of dark cloth and show only where they
  are strong, so the opening is darker and the light has edges. The fluted glass
  in the product chapters bends the same silk. The aurora, from How we work to
  the close, is unchanged.
- **It answers the scroll and the pointer:** scrolling slides the folds and
  sends a ripple through the cloth while the page moves; under the pointer the
  cloth lifts and the light follows. A finger does the same on a phone, gently,
  while it is down. On a portrait screen the ice is a little stronger and the
  silk a little lower, so the full-width words stay clear.
- **The fade on the copy's side** is stronger in the opening and the problems
  (`vig` 0.2 to 0.45), as it was in the approved demo.
- **The aurora's blue (`ground/engine.js` auroraL, `assets/aurora.svg`):** the ice
  curtain read as grey where it lay over the amber one. It is now a deeper ice,
  a little stronger, and the warm light under it dims where it falls, so it
  reads as blue. The How we work cards' own aurora carries more ice to match.
- **The client portal (`pages/Portal.jsx`, `ground/story.js` portalKeyframes):** the
  sign-in and the signed-in pages had a low aurora along the top. They now have
  the opening's dark silk, its light round the edges and the small amber glow
  kept low so it stays off the cards, a little quieter once the client scrolls.
  The legal pages keep their quiet aurora.
- Brand guidelines sections 4.1, 4.2, 7.1, 7.3 and 10.0 describe the silk.

## 2026-11-29 · The assistant's launcher carries the n.abl mark (on `claude/modest-wright-2zlwat`)

- **Ask a question (`components/AssistantMark.jsx`, `styles/components.css`,
  THE ASSISTANT'S MARK):** the glass sphere holding the three lights read as a
  marble. It is replaced by n.abl's own mark on its favicon tile and the
  brand's round ice dot for AI at work, as set out in the new section 6.6 of
  the brand guidelines. The mark holds still; under the pointer, only the full
  stop's bloom comes up. The dot pulses twice when the launcher appears and
  keeps pulsing while an answer is being written (`assistant-fab--busy`, in
  the site and portal assistants alike). The launcher now sits one layer above
  the chat panel, so the panel's shadow and answering glow pass under it
  instead of washing over it.

## 2026-11-27 · The assistant's answering glow, and one smooth light on the rings (on `claude/modest-wright-2zlwat`)

- **The chat box while the agent answers (`styles/components.css`,
  `.assistant__glow`):** the whole box now glows, soft light off every edge,
  cool with a little warmth further out. It replaces a thin line of light
  running round the border, which read as a border. On top of the glow, one
  swell of brighter light travels the edge. It is long along the edge and
  low off it, rising and falling like a wave, so it moves as one smooth
  light rather than a spark. Five soft lights a little apart make the one
  swell, each on a motion path round the box, so it bends round the corners
  instead of sticking out of them. It is cut to the outside of the glass, so
  none of it falls on the words, and it holds where it stopped between
  answers. The panel no longer clips its contents, which is what lets the
  glow sit outside it; the form rounds its own bottom corners instead. The
  client portal's assistant now has the same glow.
- **The ring on Ask a question and the main buttons (`styles/global.css`,
  THE RING):** the light that circles the button was a comet with a white
  head and a hard end. It is now one soft light moving along the ring's own
  line. It is long and gentle, its strength falling away like a bell, warm
  behind and cool ahead. It keeps its length and pace all the way round,
  rounded ends included, where the old one bunched up along the sides and
  whipped round the ends. Each ring has an inner `<i>` for it. Browsers
  without motion paths, and reduced motion, keep the ring and its glow
  without the travelling light.

## 2026-11-26 · The rest of the site in the 2026-11 brand (on `claude/modest-wright-2zlwat`)

- **One rule for the ground (`ground/story.js`):** the wisps seen bare, the
  soft blurred light, belong to the homepage's opening alone. Everywhere
  else the ground is the fluted glass (the light seen through its reeds) or
  the aurora on its own. On the homepage the glass now arrives as the hero
  is left, and the stretch from the prices to the close is the aurora.
  Other services opens on the glass and ends in the aurora; the legal
  pages and the client portal are the aurora, its curtain high behind the
  title; the discovery call's left pane shows the aurora drawing
  (`assets/aurora.svg`) instead of blurred light.

- **Other services (`pages/Services.jsx`):** the page tells its own story on
  the lit ground, in the homepage's order (`ground/story.js`,
  `servicesKeyframes`): the opening, warmth while the problems are read, the
  fluted glass for what we build (one layout of light per capability), the
  aurora for the examples, the quiet close. It used to hold the opening light
  behind every section. The three grey wireframe animations are replaced by
  scenes in the products' glass language (`film/cards.js`: `automate`,
  `analyse`, `booking`): a morning sync between three systems, three sheets
  that disagree made into one set of numbers, and a booking taken, paid for
  and put in the diary. Each is drawn small behind its problem card and
  large in its capability row, where it floats over the light unframed. The
  capability names are set in Thin; Manjari has no 600.
- **Legal pages (`pages/Legal.jsx`):** in the site's nav and footer over the
  quiet ground (`quietKeyframes`), the title in Thin, the three documents one
  step apart as chips, a contents list on a desk that marks the section
  being read, sections numbered between hairlines, and the draft notice as
  ember glass, the brand's mark for what must not be missed.
- **Client portal (`pages/Portal.jsx`, `styles/portal.css`):** the sign-in is
  the featured glass card with the trio line, the key in the mono face it is
  reserved for, and the frosted main button. The dashboard sits on the quiet
  ground under a glass bar, opens with four tiles at a glance (quotes waiting
  for review, projects being built, the next meeting, files), and shows each
  record's state as a brand chip: ember for what waits on the client, ice for
  live and done, amber for what n.abl has arranged. Prices, days and counts
  are in Thin; progress fills warm to cool; typed arrows are drawn.
- **Book a discovery call (`DiscoveryModal.jsx`):** two panes on a desk, the
  reason to book beside the form with the three lights low in its glass, the
  fields paired so it fits without scrolling; stacked on a phone. The close
  is drawn, and the sent state's tick is ice. The call length is now one
  constant (`CALL_MINUTES`), which `scripts/build-knowledge.mjs` checks the
  assistant's knowledge file against.

## 2026-11-25 · The 2026-11 brand, and a chapter for each product (on `claude/modest-wright-2zlwat`)

The brand moved to Manjari and the ember, amber and ice colourway
(`../02-brand/brand-guidelines.md`), and the homepage's middle was rebuilt
around the products.

- **Look:** Manjari throughout, the lit ground behind the page
  (`src/components/ground`), glass buttons and cards, problem, fix and result
  in ember, amber and ice. A new social card, drawn from the site's own ground.
- **What it can do, one chapter per product (`sections/Products.jsx`):** the
  See it work film and the grid of seven solution cards are replaced by one
  chapter for each of the seven products. The words on one side; on the
  other, the product's own scene (the card scenes from
  `src/components/film/cards.js`), pinned and played by the scroll, leaning
  towards the pointer. Between products the scene folds into the amber
  square, which carries the light down to the next one, across the page when
  the next one sits on the other side. Reduced motion gets each product's
  outcome as a still beside its words.
- **The scenes' interface is the brand's own (`src/styles/film.css`, THE
  PIECES):** every window, row, chip and button in the product and How we
  work scenes is now a brand component rather than the reel's dark cards
  recoloured. Glass panels with the trio line, Manjari Regular with Thin
  for big numbers and spoken lines, labels in tracked capitals, line icons
  in hairline circles, rows between hairlines, chips with the brand's
  markers (the breathing ice dot for the AI at work, the amber square for
  n.abl, the ember square for the problem and anything waiting on a
  person), frosted main buttons with the three lights inside, and
  documents as frosted glass. n.abl is marked with its square rather than
  a generic sparkle, and the typed ticks and arrows are drawn.
- **The assistant's mark (`src/components/AssistantMark.jsx`):** the flat
  amber sparkle on the Ask a question launcher (and the portal's) is
  replaced by a small sphere of dark glass with the brand's three lights
  inside it and a white spark at its centre. Its lights turn once as the
  launcher arrives and for as long as the pointer is on it; open, the spark
  turns to a cross.
- **The ring on the main buttons (`global.css`, THE RING):** under the
  pointer, Ask a question and the Book a discovery call buttons are now
  circled from outside by a ring of the brand gradient, with an arc of
  light running round it and a glow, in place of an edge that was easy to
  miss. The main button no longer clips its contents to make room for it;
  its inner light is clipped to the glass instead.
- **How we work, the five cards (`sections/Process.jsx`, `home.css` Steps):**
  in the brand's card language: the step number in Thin, the step's line
  icon in a hairline circle, and at the foot what the card turns over to
  show, with the amber square and a drawn arrow. A line runs along the top
  of the five, ember at the first step to ice at the last, and holds still
  while a card turns over to its scene. Turned over, a card shows its step
  in front of the aurora, drawn as the lit ground draws it
  (`src/assets/aurora.svg`): a wavy hem of warm light, ember into amber
  and cream, a haze with faint rays rising from it, dark below. Each card
  shows a different stretch of it, the later steps a little cooler, and it
  drifts while the card is open.
- **Firmer glass in every scene:** the scenes cannot blur what is behind
  them, so their glass is now tinted deeper (espresso at 0.84, the pills,
  chips and documents to match) to read as frosted rather than clear.
- **Room between the words and the animations:** on a desk the text column
  and the animation's box added up to more than the page's width and
  overlapped by about 32px. The text is now at most 42% of the shell and
  the box at most 600px, hanging up to 3rem into the margin, which leaves
  at least 84px between them at every width.
- **New copy:** each product now says what it is useful for and what you get.
  Every line is drawn from words the site or `assistant-knowledge.md` already
  used: the film's captions, the cases' results, the assistant's
  descriptions. No number, no client. The quotes and descriptions are the
  cards', unchanged. The copy is in `src/components/products/data.js`.
- **Navigation:** "See It Work" leaves the nav and the footer, since its
  content is now the products; `#see-it-work` still lands on them. The rail
  loses its See it work stop and the chapters renumber.
- **Retired:** the film's site version (`FilmSection.jsx`, `film/reel.js`)
  and `Solutions.jsx`. The launch films are untouched in
  `marketing/launch-video`.

## 2026-09-29 · AI implementation (on the `dev` branch)

The site repositioned as an AI implementation business for small and mid-sized
businesses. See `../01-positioning/ai-implementation-2026-09.md` for the
decision.

- **Hero:** *AI, built into your business.*, the reel's end card.
- **See it work (new):** the launch reel, run live in the page and scrubbed
  by scroll (`src/components/film`). The reel's receptionist chapter as it is,
  plus two new chapters, document AI and a back-office agent. Reduced motion
  gets the same chapters as cards.
- **What it can do:** seven solution cards replace the six problem cards. Same
  hover wipe; what they wipe to is now a small reel-style scene
  (`src/components/film/cards.js`).
- **How we work:** ends on *Run and improve*, the monthly partnership.
- **What it costs:** a fixed setup price, then Essentials, Growth and Partner
  retainers with no prices shown. Credits, the estimator and the worked example
  are gone.
- **Other services (new page, `/services`):** automation, data and analytics,
  and web, with their original cards, scenes and illustrative examples.
  Software and training are off the site.
- **Motion:** every reveal now enters through a blur, as the film's pieces do,
  and the hero arrives the same way.
- **Fix:** a duplicated `.grid` rule in `scenes.css` had been stacking the
  process steps in one column on desktop.
- **Consistency:** the assistant's knowledge, meta and structured data, the
  Terms' services line, the welcome-doc prompt and the Worker's prompt.

This covers the marketing site only: the home page, its copy, the nav and
footer, the legal pages, the shared metadata and the deployment configuration.
Portal, team space and CRM changes belong to `05-portal`, `06-team-space` and
`07-crm`.

**Adding an entry.** Date, commit, what changed, why it changed, and what was
verified. The "why" is the part worth writing — the diff already says what.

---

## 2026-08-16 — Realigned the site and the plan to the buyer's journey

Nine commits, `8e98e1d` … `7ca0e4b`, plus the reconciliation of the business
folders. Planned in [`realignment-plan.md`](realignment-plan.md), which carries
the full contradiction register and the three decisions taken on approval.

**The order changed from our taxonomy to the buyer's journey.** It was hero →
what we do → toolkit → how we work → pricing → examples → about → contact, which
asked a visitor to work through our capabilities before they had recognised
their own problem, put Python and Power BI third, and put the evidence after the
price. It is now: promise → pillars → your problem → how we help → how we work →
what we build → in practice → what it costs → afterwards → about → the ask.

**The brand promise and the pillars came back, at brand level.** The
repositioning deleted "We make your business work smarter" and the
Innovation · Automation · Optimisation strapline because both were being used as
the offer structure. Right diagnosis, wrong remedy — the problem was the layer,
not the words. The promise now leads the hero with "technology implementation"
demoted to the eyebrow, the pillars have a band of their own beneath it, and the
mnemonic is back in the footer. The offer stays problem-led.

**"Get more customers" was removed from the offer entirely.** It was defined in
the master plan as improving lead capture, follow-up and conversion, which is a
lead generation offer, and n.abl has no deliverability record, data access,
volume or proof to sell that credibly. Those systems remain internal growth
infrastructure — `10-lead-sourcing` and `11-outreach`, both of which now say so
explicitly in their first paragraph. "Understand your data" takes the slot,
which also fixes data and analytics having been reachable only through the tool
list.

**A capability layer was named.** The page went straight from the visitor's
problem to a list of vendors, so a prospect had to infer the capability from the
tooling. A new section names all six — Automation, Data & Analytics, Custom
Software, Web, AI, Training & Support — under the line that earns it: you don't
need to know what technology you need. "What we build" repeats the same six in
the same order with the detail, after the method.

**Everything else that moved:**

- Each section became its own component in `src/components/sections/`. `Home.jsx`
  now holds the order and nothing else.
- The problem cards lead with the customer's sentence as the heading, with the
  category demoted to a small label. Staggered by index rather than by column,
  so they read as a diagnostic rather than a menu dealt at once.
- Three steps became five: Listen and Recommend are now explicit. The old set
  started at Understand, which assumed the customer had already worked out and
  explained the problem.
- The examples take a fixed shape — problem, fix, result — and carry
  `provenance` and `client` fields. The "illustrative example" label is rendered
  from the data, so it cannot be edited away while true, nor left behind once a
  card becomes real. The middle example is now a data and analytics job.
- The worked example compressed from four animated counters to three lines.
  Same figures. The `Stat` counter went with it; nothing else used it.
- Credits were promoted from a pricing footnote to their own section. No pack
  size is named, because none is decided.
- About cut from three paragraphs to one, absorbed the "what you already pay
  for" list, and gained a real heading — it previously had none, leaving a hole
  in the document outline.
- The rail gained "How we help" and dropped "About", staying at eight stops for
  eleven sections.
- `.pillar__*` became `.problem__*`. "Pillar" now means the brand pillars, and
  one word for two structures is how the offer and the brand got confused.

**Claims removed.**

- *"We typically respond within 4 hours"* — the contact section, the discovery
  modal's success state, and the generated client welcome pack. Nothing measured
  it, and an unmeasured promise on a page selling reliability is a bad trade.
- *"…including when the honest answer is that it isn't worth it"* — the contact
  section. The business still declines work that would not pay for itself, and
  still shows the arithmetic; that belongs in Recommend, after listening, with
  the decision left with the client. As an ending it judged a problem we had not
  heard.

**The visual identity is provably unchanged.** `src/styles/tokens.css` has a
zero diff: no new colour, type step, radius, easing or duration. New sections are
composed from existing primitives. Two colour bugs were fixed on the way — the
footer strapline and the old response-claim rule both used `--cream-800`, which
the palette reserves for disabled states.

**Two layout defects found while checking the new sections:**

- The card-stretch fix for the problem grid was scoped to every `.reveal`, which
  turned the toolkit's row wrappers into flex containers and made their hairline
  rules shrink to the content width. Scoped to `.grid` instead.
- `grid--steps` at a 13.5rem minimum fitted only four tracks on a 1440 viewport,
  orphaning step five on its own row. The shell is narrower than its max-width
  once the gutter is taken; the minimum is now 11.5rem.

Verified: zero horizontal overflow at 390, 820 and 1440px; all 51 reveals
resolve visible under `prefers-reduced-motion`; heading order h1 → h2 → h3
throughout; every rail anchor resolves.

**Not changed, and still outstanding:** the privacy and terms pages still
describe n.abl as "an automation consultancy", and the metadata and share card
still carry the previous hero. See the README's next actions.

---

## 2026-08-15 — Repositioned the site as a technology implementation partner

`7db234d` · 13 files, +326 / −103

The current state of the site. This is the change the rest of this folder
describes.

**The offer structure changed from tool-led to problem-led.** Three pillars —
Innovation, Automation, Optimisation — became the six categories a business
owner actually arrives with: save time, reduce mistakes, get more customers,
build something new, train your team, fix something. The pillars described the
disciplines being practised, arranged for the practitioner's convenience. Nobody
wakes up needing optimisation. They wake up knowing a job takes all morning and
should not.

**The invented metrics were deleted.** The impact section counted "47 businesses
transformed", "£2.1M+ estimated client savings unlocked", "3x average efficiency
improvement" and "100% delivered inside your existing stack". None of those
things happened. A prospect can act on a number, so an invented one is not
decoration — it is a false claim, and it is the first thing that falls apart in
a room with a real client.

**That slot now carries pricing**, which is true and is the question every small
business asks first: the two pricing categories, the worked example from the
master plan (£240 a month becomes £40, saving £200 a month and £2,400 a year),
and credits instead of a retainer. The figures are labelled as illustrative
arithmetic rather than an average of work that has not been done.

**The case cards lost their fabricated attributions.** "Retail Operations — UK
SME", "Sales Team — B2B Technology" and headline outcomes like "14 hours of
weekly reporting. Gone." and "60% more accurate" are gone. The section now says
in its own standfirst that these are examples, not a client list, and that
clients are named only with permission.

Everything else that moved, in one list:

- Hero: "We make your business work smarter" became "Tell us what's costing you.
  We build the fix". The eyebrow changed from "Automation studio" to "Technology
  implementation partner".
- The systems section became the toolkit, grouped by what a job needs rather
  than by vendor. The old list was a Microsoft-and-SAP CV: Fabric, Snowflake,
  SAP S/4HANA, Salesforce, Clari, Copilot Studio, Polaris. The new one leads
  with automation and custom software, and puts "AI, where it earns its place"
  fifth of six.
- Steps: Audit / Build / Optimise became Understand / Build / Hand over.
- Section ids: `your-systems` → `toolkit`, `impact` → `pricing`. Nav, footer and
  the scroll rail's chapter labels changed with them, and a Pricing link was
  added to both the nav and the footer.
- Glyphs: three discipline glyphs became six category glyphs, in the same
  geometric language.
- Footer strapline: "Innovation · Automation · Optimisation" became "A
  technology implementation partner for small businesses." The base line changed
  from "Powered by your stack" to "No retainers."
- `index.html`: new title, description, `og:title` and `og:description`.
- `public/brand/og.png` regenerated with the new headline.
- The stat counter now groups thousands, because £2400 read as a part number
  rather than as money.

Two layout defects were found while checking the new sections on a phone, and
fixed in the same commit:

- The horizon spark travelled to 92% of its container plus its own 90px width,
  so its right edge left the container and widened the document. Every page had
  a sliver of sideways scroll that grew as the animation ran.
- The closed mobile menu was parked off-screen by transform alone, so it stayed
  in the layout and its links stayed focusable behind a menu nobody had opened.

Verified: the commit records 41/41 UI assertions and 19/19 security checks
passing, and zero horizontal overflow at 390, 820 and 1440px.

Not changed, and still outstanding: the privacy and terms pages still describe
n.abl as "an automation consultancy" offering "consultancy, automation and
optimisation services". See the README's next actions.

---

## 2026-08-15 — Motion fixes

`a9064a8` — stopped the reveal animation replaying at the viewport edge.

`fe92c70` — reveal on exit as well as entry, and stopped the scroll rail
overlapping the text.

---

## 2026-08-15 — The wordmark became drawn artwork

`a06d9d4` — the wordmark is drawn rather than set in a typeface. It is a 13-unit
monoline stroke with butt caps and true-circle curves, mastered at
`public/brand/wordmark.svg` and `mark.svg`.

`e05c6bf` — respaced optically. Gaps between outer edges are 7 / 7 / 13 / 10.

`fc487fd` — the drawn letterforms applied everywhere, not just in the `Logo`
component, so the intro curtain, the favicon and the nav all show the same
letterform.

This is brand work, recorded here because it is visible on every page of the
site. The specification lives in `02-brand`.

---

## 2026-08-15 — Brand assets regenerated

`5bb68a9` — the old brand assets replaced with a regenerated set. The old
identity was electric lime `#B8FF00` on pure black `#0A0A0A`. It does not come
back.

---

## 2026-08-15 — Netlify build pointed at the repository root

`476badc` — the site previously published a `nabl website` folder directly, with
no build step. That folder is gone. `netlify.toml` now sets `base = ""`,
`command = "npm run build"` and `publish = "dist"`.

One warning survives in that file and is worth repeating: Netlify reads
`netlify.toml` from the site's **base directory**. If the base directory is
still set to the old folder in the Netlify UI, the file is never read at all and
the build fails looking for a folder that no longer exists. That single setting
cannot be overridden from the file itself.

---

## 2026-08-14 — Portal, legal pages, scroll journey and brand imagery

`0aa2bc7` — added the client portal at `/portal`, the three legal pages at
`/privacy`, `/terms` and `/cookies`, the scroll rail and chapter markers, the
node-field canvas, the horizon divider, and the Open Graph image.

Every legal page shipped, and still ships, with the draft notice: these have not
been reviewed by a solicitor and must not be relied on as binding.

---

## 2026-08-14 — Rebrand v2: the site as it now exists

`aabf13d` — the React 18 + Vite foundation, the design-system tokens, the logo
component and the marketing site itself. This is where the current site begins.
Everything before it was a different codebase.
