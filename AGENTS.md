<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Public masterclass enquiries are validated in a TanStack server function and written through the server-side privileged client; uploaded references stay in private storage because visitors must never read other people's submissions.

- Group session availability is managed in Lovable Cloud `group_sessions`; reserve and release its `capacity` seats transactionally via request triggers to prevent overbooking.

- Roles live in `user_roles` and are checked with `has_role()` inside RLS; signed-in pages under `src/routes/_authenticated/` read and write through the browser client so the database, not the UI, enforces who may do what.

- Consent state is read and written only through `src/lib/consent.ts`; its defaults script must stay the first `head()` script in `__root.tsx` so no tag runs before the visitor's choice.

- Workshop types live in `workshop_types` and are assembled for the site by `buildWorkshopTypes`; the type name is the request's `goal`, so it is immutable after creation and the server re-checks it against published types.

- Visit statistics are first-party: `PageViewTracker` posts cookieless page views to `page_views` through a server function, and admins read them only via the `admin_site_stats` RPC, so no person can be identified; the random visit ID lives only in the tab, not device storage.

- Payment provider secrets stay in project secrets, never in tables; `payment_settings` holds only non-secret options the admin edits.

- Payments: what is due comes only from `paymentPlan` and the sum of succeeded `workshop_payments`; YooKassa payments are created and confirmed only in server code, and the webhook takes just the payment id and re-fetches its status from YooKassa because notifications are unsigned. `/pay/$requestId` is a capability link by request UUID, so it must never return participant personal data.

- Self-hosting (Timeweb) lives only in `Dockerfile`, `docker-compose.yml` and `edge/`: the image builds with `NITRO_PRESET=node-server` and rewrites the browser Supabase URL to the site's own API domain at build time, so `vite.config.ts` and the generated Supabase client stay untouched and the Lovable build keeps working. Browsers must never be pointed at `*.supabase.co` directly because it is unreliable for Russian visitors.

- Every email is rendered by `renderEmail` (`src/lib/email-templates.ts`) and sent through `sendTimewebMail`; sign-up and password-reset links are created server-side with `auth.admin.generateLink` and verified in the browser with `verifyOtp` on a button press, so Supabase's own mailer and `*.supabase.co` links are never used. Links use `currentSiteOrigin()` and `renderEmail` canonicalization, which always return the published domain to prevent local or preview links in mail.

- Analytics events go only through `trackEvent` (`src/lib/analytics.ts`), which whitelists non-personal params; clicks are tagged with `data-track`.
- Yandex Metrika is initialized only after analytics consent; never record private account or payment pages, URL query tokens or session replay, to protect participant data.

- The site's public origin comes only from `siteOrigin()` in `src/lib/site-url.ts` (env `PUBLIC_SITE_URL`, technical hosts rejected); canonical, og:url, JSON-LD, `/sitemap.xml`, `/robots.txt` (a server route, no `public/robots.txt`) and email links use it and never the request host, so preview and hosting domains cannot leak into search results.

- Workshop pages live at `/workshops/$slug`; `workshop_types.slug` is filled and kept immutable by a database trigger (same transliteration as `workshopSlug`), and the route loader 301-redirects a legacy name segment via `resolveWorkshopAddress`, so published links never break.

- JSON-LD is built only by `src/lib/seo.ts` from loader data shown on the page; never add ratings, reviews, hours or prices that are not in published data, and keep the postal address to the contacts page's LocalBusiness.

- `/account` and `/admin` get `X-Robots-Tag` and `no-store` from `privatePagesMiddleware` in `src/start.ts` and render client-only (`ssr: false`), so no private data reaches unauthenticated HTML.

- Share images (og:image, twitter:image) are set through `pageHead({ image })` and served from the site's own origin: static files in `public/og/` or `/og/workshops/$slug`, which streams a published workshop's picture; signed storage URLs expire and must never appear in head tags.

- Unknown addresses resolve to the splat route `src/routes/$.tsx`, which throws `notFound()` so the response is 404 with `notFoundHead()` (noindex, follow); every not-found view reuses `NotFoundPage`.

- User management (list, manual add, admin role) runs only in `admin-users.functions.ts`: each function checks `has_role` with the caller's client before touching the privileged client, and admin grants keep `user_roles` and `admin_emails` in step because the auth trigger re-grants from that list.

- Visitor-facing submissions wrap notification emails in `settleWithin` so a slow or blocked mail server never holds the form; the send result goes to the server log.

- Telegram authentication uses one-time server-stored browser/bot challenges with explicit bot confirmation; server-issued Supabase magic links establish existing sessions, and verified Telegram IDs never come from editable profiles.
- Telegram notification credentials stay server-only; admins explicitly activate the webhook after deployment so preview work cannot redirect the live bot.
- All Telegram calls go through `callTelegram` in `src/lib/telegram.server.ts`: a BotFather token (`TELEGRAM_BOT_TOKEN`) means direct `api.telegram.org`, otherwise the Lovable connector gateway, because the self-hosted server has no gateway key.
- Bell notifications are rows in `notifications` written only by database triggers on the source tables, so every writer (browser, server, webhook) is covered; the app only reads them and sets `read_at`, and the actor never gets a notice about their own change.
- Every booking belongs to an account: `submitWorkshopRequest` uses the verified caller or creates one via `booking-account.server.ts` and refuses guests. Browser checks stub `/_serverFn/` POSTs by body: hashed URLs make unmatched stubs submit real requests.
- Admin and account lists use `ListFilters` (URL `q`, `f`): the owner needs filters.
