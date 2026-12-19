/* ============================================================
   inbound-intake — what arrives for the team, filed and sorted.

   The site's form, a copy of each email to hello@nabl.agency (forwarded
   by IONOS to Cloudflare Email Routing, handed on by the site's Worker)
   and Cal.com bookings. Each is sorted by fixed rules (qualify.mjs) and
   filed by public.inbound_ingest(); a real enquiry from someone new
   becomes a lead. The form's sender gets one confirmation email.

   Deploy (needs Alex's OK), without the gateway's JWT check, because
   the form, the Worker and Cal.com carry no Supabase session:
     supabase functions deploy inbound-intake --no-verify-jwt

   Secrets (Edge Functions → Secrets). Each one switches on one part;
   without it that part answers "not set up" and nothing else changes:
     INTAKE_SECRET     shared with the Worker, for /email
     BOOKING_SECRET    the Cal.com webhook's secret, for /booking
     MAIL_API_KEY      a Resend key (re_…), for the form's confirmation
   Settings, not secret:
     MAIL_FROM         default "n.abl <hello@nabl.agency>"
     MAIL_REPLY_TO     default hello@nabl.agency
     BOOKING_URL       the Cal.com booking page, offered in the confirmation
     WHATSAPP_NUMBER   international digits, e.g. 447700900123, for a
                       click-to-chat link the person opens themselves

   Everything that decides anything is in handler.mjs, qualify.mjs and
   confirm.mjs, tested in Node by scripts/check-inbound.mjs.
   ============================================================ */

import { handle } from './handler.mjs'

Deno.serve((req: Request) => handle(req, {
  SUPABASE_URL: Deno.env.get('SUPABASE_URL') ?? '',
  SUPABASE_ANON_KEY: Deno.env.get('SUPABASE_ANON_KEY') ?? '',
  SUPABASE_SERVICE_ROLE_KEY: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  INTAKE_SECRET: Deno.env.get('INTAKE_SECRET') ?? '',
  BOOKING_SECRET: Deno.env.get('BOOKING_SECRET') ?? '',
  MAIL_API_KEY: Deno.env.get('MAIL_API_KEY') ?? '',
  MAIL_FROM: Deno.env.get('MAIL_FROM') ?? '',
  MAIL_REPLY_TO: Deno.env.get('MAIL_REPLY_TO') ?? '',
  BOOKING_URL: Deno.env.get('BOOKING_URL') ?? '',
  WHATSAPP_NUMBER: Deno.env.get('WHATSAPP_NUMBER') ?? '',
}))
