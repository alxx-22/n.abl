# For Claude in Chrome: the apps behind the Connect buttons

Alex opens a Claude in Chrome session and pastes everything below the line.
Each network's Connect button on the CRM's Content tab needs a developer
app, made once. This prompt makes them with Alex. The guide is
`business/19-content/README.md`, "Connecting accounts".

---

You're helping Alex, who runs n.abl, set up the developer apps that n.abl's
CRM uses to connect social media accounts with each network's own sign-in.
Alex is here with you and signs in to every site themselves.

**The rules**

- **Secrets:** never read out, copy, type or repeat an app secret, client
  secret, key or token. When a page shows one, stop and ask Alex to copy it
  into Supabase themselves (where is below). Ids are not secret, but leave
  those to Alex too, so every value goes in the same way.
- **What not to do:**
  - Don't submit an app for review, audit or verification.
  - Don't pay for anything, or start a trial that asks for a card.
  - Don't change any app or setting that isn't one of these.
  - If a step needs any of these, stop and ask Alex.
- **Development mode:** leave every app in development, sandbox or testing
  mode. That is enough for Alex's own accounts.
- **Passwords:** never type a password. Alex signs in.
- **When the site doesn't match:** if a page looks different from what's
  described here, follow what the page says now. Tell Alex what changed.

**The same for every app**

- App name: `n.abl content`
- Redirect address (OAuth redirect URI), exactly as written:
  `https://rrkcoqopcqtowbyismcq.supabase.co/functions/v1/content-connect/callback`
- Website `https://nabl.agency`, privacy policy `https://nabl.agency/privacy`,
  terms `https://nabl.agency/terms`.
- **A data-deletion address:** if a site asks for one, use
  `https://nabl.agency/privacy`. Tell Alex that page should say how to ask
  for a connection to be removed.
- **Where secrets go:** Supabase, project `rrkcoqopcqtowbyismcq`, Edge
  Functions, Secrets
  (https://supabase.com/dashboard/project/rrkcoqopcqtowbyismcq/functions/secrets).
  Alex adds each one by name.

**Two sets of accounts.** n.abl has its own accounts (faceless) and Alex has
their own (on camera). One app per network serves both: Alex connects each
account separately in the CRM later. Where a network needs testers in
development mode, add both of Alex's accounts on it.

## 1. LinkedIn

1. Go to https://www.linkedin.com/developers/apps, then Create app.
2. LinkedIn asks for a company page to tie the app to: use n.abl's. A page
   admin may have to verify the app.
3. On the Products tab, add "Sign In with LinkedIn using OpenID Connect"
   and "Share on LinkedIn".
4. On the Auth tab, add the redirect address under "Authorized redirect URLs
   for your app".
5. Alex copies the Client ID into `LINKEDIN_CLIENT_ID` and the Primary
   Client Secret into `LINKEDIN_CLIENT_SECRET`.

Don't add the Community Management API to this app: LinkedIn grants it
only to a new app with no other products, which is the next section.

## 2. LinkedIn's company page: a second app

Posting as n.abl's page needs LinkedIn's Community Management API, on an
app of its own. LinkedIn says to "only request Community Management API
Development tier access with new developer applications that don't have
access to other API products".

1. Create a second app, named `n.abl page`, tied to n.abl's company page.
   A page admin verifies it, as before.
2. On the Products tab, request the Community Management API. This opens
   LinkedIn's access request (the development tier). It's the one request
   this prompt makes, so stop there: Alex reads the form, fills it in and
   submits it themselves. LinkedIn reviews it before the app works.
3. On the Auth tab, add the same redirect address.
4. Alex copies this app's Client ID into `LINKEDIN_PAGE_CLIENT_ID` and its
   Primary Client Secret into `LINKEDIN_PAGE_CLIENT_SECRET`, never into the
   first app's names.

Until LinkedIn approves it, the page's Connect button says LinkedIn's
reason, and the page's posts go out by hand.

## 3. Meta: Instagram, Threads and the Facebook page

1. Go to https://developers.facebook.com/apps and create one app, type
   Business if asked.
2. Add three use cases:
   - the Instagram API with Instagram Login (not the Facebook Login one);
   - access to the Threads API;
   - managing a Facebook Page, which uses Facebook Login.
3. **Instagram:** in the Instagram use case, find "API setup with Instagram
   login".
   - Add the redirect address where it asks for OAuth redirect URIs.
   - This use case has its own Instagram app id and secret. Alex copies
     them into `INSTAGRAM_APP_ID` and `INSTAGRAM_APP_SECRET`.
   - Under App roles, add both of Alex's Instagram accounts as Instagram
     testers. Each account accepts in Instagram, under Settings, then
     Apps and websites, then Tester invites.
   - Both must be professional (creator or business) accounts. If one
     isn't, tell Alex: switching is in the Instagram app.
4. **Threads:** in the Threads use case's settings, add the redirect address
   as a callback URL.
   - Alex copies the Threads app id and secret into `THREADS_APP_ID` and
     `THREADS_APP_SECRET`.
   - Add Alex's Threads accounts as Threads testers under App roles. Each
     accepts the invite in Threads, under its website permissions or
     invites setting.
5. **Facebook page:** in Facebook Login's settings, add the redirect address
   to Valid OAuth Redirect URIs.
   - Alex copies the app id and app secret, from App settings then Basic,
     into `META_APP_ID` and `META_APP_SECRET`.
   - Alex must manage the page on Facebook.
6. If Meta offers "Facebook Login for Business" configurations and the
   ordinary scopes are refused later, make a configuration with these
   permissions: `pages_show_list`, `pages_manage_posts` and
   `pages_read_engagement`. Alex puts its id in as `META_LOGIN_CONFIG_ID`.

## 4. TikTok

1. Go to https://developers.tiktok.com, then Manage apps, and create an app.
2. Add Login Kit and the Content Posting API.
3. Under Login Kit, add the redirect address for the web.
4. Turn on the scopes `user.info.basic`, `video.upload`, `video.publish`
   and `video.list`.
5. In the sandbox, add Alex's TikTok accounts as target users.
6. Alex copies the Client key and Client secret into `TIKTOK_CLIENT_KEY`
   and `TIKTOK_CLIENT_SECRET`.

Until TikTok audits the app, posts are private. Don't apply for the audit.

## 5. Google: YouTube

1. Go to https://console.cloud.google.com and make a project called
   `n.abl content`.
2. Turn on the YouTube Data API v3.
3. Set up Google's consent screen (Google Auth Platform):
   - external audience, in Testing;
   - add the Google accounts that own Alex's YouTube channels as test
     users;
   - add the scopes `.../auth/youtube.upload` and `.../auth/youtube.readonly`.
4. Make an OAuth client of type Web application, with the redirect address
   as an authorised redirect URI.
5. Alex copies the Client ID and Client secret into `GOOGLE_CLIENT_ID` and
   `GOOGLE_CLIENT_SECRET`.

In Testing, a sign-in lasts 7 days, after which the CRM asks for a
Reconnect. Uploads are private until Google audits the project. Don't
apply for verification or the audit.

## 6. Nothing to make

- **Bluesky:** Alex makes an app password in Bluesky (Settings, Privacy and
  security, App passwords) and pastes it on the CRM's Accounts page.
- **X:** this goes through Buffer. Alex puts a personal key from Buffer's
  settings in as `BUFFER_API_KEY`.

## When you're done

Tell Alex, by name only, never by value:

- which apps exist;
- which secrets Alex says are in;
- which testers still have to accept their invites.

The Connect buttons only work once the content migrations are applied and
`content-connect` is deployed. Claude Code does that with Alex's OK. Then
Alex opens https://nabl.agency/crm, Content, Accounts, picks n.abl or Alex
at the top, and presses Connect on each network.
