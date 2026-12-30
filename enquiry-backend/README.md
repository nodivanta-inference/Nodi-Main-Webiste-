# Nodivanta Isolated Enquiry Backend (`enquiry-backend/`)

Static GitHub Pages (`nodivanta-inference.github.io/Nodi-Main-Webiste-/`) cannot execute server-side code or hold mail-delivery credentials safely. In compliance with **P01**, **P02** and **P07**:

1. **Honest Static Front-End Posture:** When `window.NODIVANTA_ENQUIRY_ENDPOINT` is unconfigured on static GitHub Pages, `work-with-us.html` explicitly disables automated network submission (never simulating a fake delivery), provides an explicit **Open pre-filled email draft** action preserving the visitor's selected initiative and sector, displays a one-click copyable `nodivanta@gmail.com` button for webmail users, and uses `method="post" action="#enquiry-form"` + `<noscript>` guidance so personal information never leaks into browser URLs even if scripts are disabled.
2. **Isolated Zero-Dependency HTTPS POST Handler (`server.mjs`):** Ready for deployment on any controlled Node.js 18+ container, VM or serverless worker behind HTTPS (`https://api.nodivanta.com/api/enquiries`).

## Security & Reliability Controls

- **Strict Method & Query Guard:** Rejects `GET` submissions (`405`) and rejects any `POST` containing URL query parameters (`400`) so personal data cannot enter server access-log URLs.
- **Bounded Lengths & Allow-Lists:** Enforces `16 KB` raw body cap (`413`), `name <= 120`, `organisation <= 160`, RFC-safe `email <= 160` without CR/LF characters, `message <= 3,000`, and exact server-side allow-lists for all 18 initiatives/services and 9 sectors.
- **Abuse Filtering:** Hidden `website_url` honeypot check + per-IP sliding-window rate limiter (`429` with `Retry-After`).
- **Acceptance vs Confirmed Delivery:** Returns `HTTP 202` (`deliveryStatus: "accepted_queued"`) when queued or running in mock queue mode, `HTTP 200` (`deliveryStatus: "delivered"`) only when upstream mail transport confirms acceptance, and `HTTP 502` (`retryable: true`) on transport failure so the client UI can retry cleanly.
- **Minimal Logging:** Operational logs record only timestamp, `referenceId`, HTTP status, `topic`, `sector` and `deliveryStatus`—never names, email addresses or message bodies.

## Reproducible Verification Suite

Run both the TwinWaters synthetic water-balance arithmetic suite (`P11`) and the enquiry handler mock integration suite (`P01`/`P07`) locally without sending any live messages:

```powershell
node enquiry-backend/test-suites.mjs
```
