# LinkedIn module (Alex's PC only)

Reads LinkedIn's public jobs search for UK selling roles and uploads the adverts to the CRM. The CRM matches each employer to Companies House and queues it for the research agents.

```
cp scripts/linkedin/.env.example scripts/linkedin/.env   # then fill it in
npx playwright install chromium                           # once
node scripts/linkedin/jobs.mjs --dry-run                  # look, upload nothing
node scripts/linkedin/jobs.mjs                            # search and upload
```

The full setup, the safety rails and what's not built yet (finding decision-makers and post engagers, which need a separate LinkedIn account) are in [`business/10-lead-sourcing/job-boards-setup.md`](../../business/10-lead-sourcing/job-boards-setup.md).
