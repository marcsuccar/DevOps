# CaptionLeb Studio 6.6

On Windows, follow INSTALL-WINDOWS.txt. The Windows ZIP includes JavaScript dependencies. The Bash instructions below are for source installations.

Use Node.js 24, FFmpeg and FFprobe with libass, H.264, VP9, Opus and Arabic fonts. Use a recent Chrome or Edge browser.

Account saves include the source video when attached, captions, word styles, AI settings and playback position. Back up the entire data directory with the server stopped. Database snapshots omit videos stored in projects/. Download a portable .cleb from Files for a separate project backup. Old JSON files still open but require the original video.

## Start the platform locally

1. Extract the archive. Open a terminal in captionleb-ai. Run `npm ci`.
2. Copy .env.example to .env. Local registration, projects, brand templates and FFmpeg exports work without service keys. Add API credentials to the server only.
3. Before opening registration, create your owner account with a new email and a 12–200 character password. In Bash run the following commands. The password stays out of command history. An existing customer cannot be promoted by this command.
4. Sign in at http://127.0.0.1:3000 using that exact origin. Use a separate browser profile and a different email to test registration as a customer.
5. Run `npm test` for local checks. The provider tests use test credentials, a simulated OAuth exchange, a synthetic signed Stripe webhook and mock AI responses. They do not make real purchases.

```bash
read -rsp 'Owner password: ' secret
printf '%s' "$secret" | npm run admin -- owner@example.com
unset secret
npm start
```


## What to try

- AI generation uploads the video, measures it with FFprobe and asks you to confirm the minutes. The server verifies the quote, reserves minutes once, and refunds failed or interrupted work. An exactly 60-second file uses one minute. A 60.01-second file uses two. Edited captions and renders use no minute credits. A fresh generation is charged again.
- Video history lets you return after leaving a queued task. Use Refresh to check the latest 100 jobs. Failed work shows a generic error. Queue state is stored in SQLite. One asynchronous worker runs inside the server. Queued work survives restarts, while interrupted work is marked failed. Run exactly one instance per database.
- Plans & billing includes a one-time trial, five monthly tiers in USD, redemption of bonus minutes, renewal controls and paid invoices. Each paid period replaces the monthly balance. Bonus minutes persist and are spent last. New plan prices and limits affect new subscriptions. To change a paid tier with these inline prices, stop renewal and subscribe to the new plan at the end of the current term. Admin plan grants replace the allowance for 30 days on accounts without an active Stripe subscription. Suspension revokes sessions. Manage recurring charges separately.
- Admin shows customer status, credits, promotions, pending and failed work, storage, server process metrics, pricing, database snapshots and an activity log. Monthly figures use UTC. Revenue means gross paid subscription invoices before fees, refunds or tax adjustments. Record actual OpenAI and ElevenLabs monthly totals from dedicated provider bills. This is manual reconciliation. The app separately meters successful audio seconds, alignment seconds and reported text tokens, then estimates per-customer cost. Actual bill amounts are allocated by each customer's share of the provider estimate. If there is no metered usage the bill stays unallocated. Provider retries, discounts and unrelated usage may affect the comparison. Update the rate variables in .env to match your contracts.

## Service setup

- OpenAI uses OPENAI_API_KEY. Confirm your organization can access the configured models. Test with short clips in your target languages. ElevenLabs is optional and requires ELEVENLABS_API_KEY plus explicit selection of forced alignment.
- Google requires a Web OAuth client, a configured consent screen and the exact callback `PUBLIC_ORIGIN/auth/callback`. For local testing register http://127.0.0.1:3000/auth/callback. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Google identity is associated by verified subject. Existing password accounts with the same email are not automatically linked.
- Stripe requires STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET from the same test account. Configure a webhook at `PUBLIC_ORIGIN/stripe/webhook` with invoice.paid, customer.subscription.updated and customer.subscription.deleted. Use a recent event schema with parent.subscription_details. Configure the hosted customer portal for payment method updates, invoices and end-of-term cancellation. Keep plan switching disabled in the portal because the allowance comes from the original subscription metadata. Test checkout, renewal, failed payments, replay and cancellation in sandbox before using live keys. Only signed paid invoice events issue minutes. Canceled checkout links may be resumed for about 55 minutes. Refunds, disputes and taxes require operator reconciliation. Confirm payment provider eligibility in your business country.
- Restart after changing secrets. Never place keys in public files, frontend code or the repository. No email sender, account verification email, automated password recovery or MFA is bundled. Use INVITE_CODE for a restricted pilot. New Google registrations are disabled during invite-only testing.

## Deployment and recovery

The Compose deployment targets one Linux VM with Docker Compose and persistent encrypted storage. It was prepared here without a live cloud deployment or Docker runtime test. Use a dedicated test host first.

1. Point a DNS name you control at the VM. Set DOMAIN in .env without protocol, path or port. Set INVITE_CODE before starting a pilot. Keep .env private. Restrict inbound traffic to the Caddy HTTPS and HTTP ports plus your controlled management channel. Do not expose port 3000. Use a managed firewall and encrypted disk. Configure service callbacks against the HTTPS domain.
2. Run `docker compose build`. Create the admin before exposing the service. In the Bash example above replace the npm admin command after the pipe with `docker compose run --rm -T studio node backend/store.js owner@example.com`. Then run `docker compose up -d`. Caddy handles TLS. Check `docker compose logs` and verify authentication, storage persistence and a short export. Use one trusted proxy hop.
3. The private volume holds studio.db, its WAL, backups and media. For a manual snapshot run `docker compose exec studio npm run backup` or use the admin button. A snapshot is made on startup and daily. Only seven most recent snapshots remain. They include account and caption data and may contain sessions. Store encrypted off-host copies separately. Local copies alone cannot recover a lost volume.
4. To restore, stop studio, preserve the current private directory, and copy a verified snapshot to a fresh data directory as studio.db without the old WAL or SHM. Test in isolation. Clear sessions and check queued jobs, unavailable media and payment events since the snapshot before resuming billing. Media is deliberately excluded. Never restore over a running instance.
5. The default 20 GiB limit applies to pending uploads and saved originals per account. Configure STORAGE_GB based on disk size. Up to six transfers, three outstanding jobs, 100 jobs per rolling day, ten AI edit jobs daily and 250 account saves per customer are allowed by default. Free disk space, CPU, bandwidth and provider costs remain finite. Incomplete uploads are purged after roughly an idle hour or server restart. Job sources are deleted after processing, and results expire after RETENTION_HOURS (default 24). Saved items persist until removed. Account history, activity and billing records persist.

## Before accepting paying customers

Replace the draft terms and privacy pages in portal with business-specific reviewed text. Establish deletion procedures and retention rules. Confirm data processing arrangements, payment and tax setup, quotas and support. Add account recovery, email verification, stronger admin authentication and fraud controls. Run a security review with proper media isolation, resource limits and a load test on your actual VM. Move workers into isolated services before processing untrusted files at public scale. This release has no independent penetration test, high availability, managed off-site backups or guaranteed throughput.

## Editing

Choose a video, select the language or auto-detect, then add vocabulary and instructions. For example, “Keep Lebanese Arabic in Arabic script, preserve English brand names and remove filler words.” Generate captions or import an SRT or full-timestamp VTT. Apply instructions to existing lines to revise wording without sending audio again. This preserves timestamps and cue count. Review AI output before publishing.

Click individual words below each line for permanent emphasis. Text changes clear that line’s marks. Use the highlight color and animation menus for the entire track. Karaoke and word reveal follow saved word timings. Lines without word timings use equal spacing. Font availability, Arabic shaping, wrapping, animation and background box rendering can vary between browser preview and libass. Preview shows one active cue at a time. Avoid overlapping lines.

## Delivery

- MKV at original size copies video and audio streams unchanged with selectable styled ASS captions. Play in VLC or mpv. Resizing re-encodes video with letterboxing.
- MP4 and MOV use H.264 with selectable quality with AAC. WebM uses VP9 CRF 18 and Opus. These permanently render captions and are lossy. Use original-size MKV for exact source streams. Burned formats target SDR 8-bit playback.
- ASS preserves styles and effects. It uses the video to determine dimensions. SRT and VTT export plain text locally.
## AI and capacity

Generation uses gpt-transcribe. FFmpeg decodes audio continuously at 16 kHz. Up to 20 seconds of audio are sent per call, preferring a quiet cut after 12 seconds. Silent windows are skipped. Notes trigger a separate editing pass using gpt-6.3-astra by default. AI text edits submit text and instructions only. OpenAI usage is billable. No credentials are included.

### Timing choices

- Local is the default. It excludes quiet audio frames, estimates word durations from spelling and distributes words across active audio. It does not recognize phonemes. Background music, quiet speech, long pauses, chunk boundaries and code-switching can cause errors. Review the output.
- For optional forced alignment, set ELEVENLABS_API_KEY in .env, restart and choose ElevenLabs in Word timing before generating. This sends audio and transcript to a separate billed service. Missing credentials block this mode. If an alignment fails or the words or timestamps do not match, that section falls back to local estimates with a warning.
- Edited lines with changed wording use estimated timing. Leave gaps for pauses. Changing the cue duration scales the saved offsets. Split uses the closest internal word boundary to playback, or the midpoint if playback is outside the line. Merge joins the next non-overlapping line.
- Use the timeline to seek. Review issues filters empty lines, overlaps, invalid times, lines beyond the video and reading speed above 21 characters per second. These are editorial checks and do not guarantee accuracy.

The automated tests use local mocks for both paid services. Check a representative short clip before processing long footage. See https://developers.openai.com/api/docs/guides/speech-to-text and https://elevenlabs.io/docs/api-reference/forced-alignment/create .

