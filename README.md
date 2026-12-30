# All Season Roofing Contractor — `allseasonroofingflorida.com`

Static **HTML / CSS / Vanilla JS** website built for **All Season Roofing Contractor** (Pompano Beach, Florida) and configured for **Cloudflare Workers with Static Assets** (`npx wrangler deploy`).

## Hosting: Hostinger
The live site is on Hostinger. Upload the repository (including the hidden `.htaccess` and `.well-known/`) to `public_html`.
- `.htaccess`: redirects, headers, 404 page, Markdown negotiation, `/mcp` and `/api/lead` routing.
- `mcp.php`: the MCP server. Keep it in step with `src/mcp.js`.
- `api/lead.php`: emails form submissions with PHP `mail()`; the `info@` mailbox must exist in hPanel.

The Cloudflare files and sections below (`wrangler.jsonc`, `src/`, `_headers`, `_redirects`) are not used by Hostinger.

## Cloudflare Deployment Settings
- **Build command:** *(leave empty)*
- **Deploy command:** `npx wrangler deploy`
- **Config file:** `wrangler.jsonc` (serves `.` as static assets with `auto-trailing-slash`, `404-page`, and runs `src/worker.js` for every path except `/assets/*`)

## Expired Domain Setup (`www` + non-`www` & HTTP/HTTPS)
All 15 originally indexed URLs, the live Google Business Profile Appointments URL (`/roofingcontractorpompanobeach/`), and the homepage (`/`) are preserved verbatim using `<slug>/index.html` trailing-slash directories. All canonical tags, `sitemap.xml`, and JSON-LD point to `https://allseasonroofingflorida.com/.../`.

To ensure every indexed **`www`**, **`http://`**, and **non-`www`** variant consolidates cleanly with **301 redirects** (zero redirect loops on `*.workers.dev` previews):

1. Attach **both** custom domains in **Cloudflare Dashboard → Workers & Pages → `<your worker>` → Settings → Domains & Routes**:
   - `allseasonroofingflorida.com`
   - `www.allseasonroofingflorida.com`
2. Enable **SSL/TLS → Edge Certificates → Always Use HTTPS** (`http://` → `https://` 301).
3. Add **one Single Redirect Rule** under **Cloudflare Dashboard → Rules → Redirect Rules**:
   - **Rule name:** `Redirect www to apex`
   - **Expression:** `(http.host eq "www.allseasonroofingflorida.com")`
   - **Type:** `Dynamic`
   - **Expression:** `concat("https://allseasonroofingflorida.com", http.request.uri.path)`
   - **Status code:** `301`
   - **Preserve query string:** Enabled
4. Verify in **Google Search Console** using a **Domain property** (`allseasonroofingflorida.com`) covering `www`, non-`www`, `http`, and `https`, and submit `https://allseasonroofingflorida.com/sitemap.xml`.
5. Cloudflare serves `404.html` with a true HTTP `404` status for removed old URLs (preventing soft-404 errors).

## Lead Form Setup (`POST /api/lead` via `src/worker.js`)
Set **one** provider in **Cloudflare Dashboard → Workers & Pages → `<your worker>` → Settings → Variables and Secrets**:

- **Option A — Resend (recommended):**
  - `RESEND_API_KEY` *(secret)*
  - `LEAD_FROM_EMAIL` *(e.g. `All Season Roofing Contractor <noreply@allseasonroofingflorida.com>` once domain is verified in Resend)*
  - `LEAD_TO_EMAIL` *(optional; defaults to `info@allseasonroofingflorida.com`)*
- **Option B — Web3Forms:**
  - `WEB3FORMS_ACCESS_KEY` *(secret)*

Until an API key is configured, the form cleanly falls back to displaying a one-click `mailto:info@allseasonroofingflorida.com` link and `+1 954-515-8702`.

## Agent Readiness
After editing page content, run `python3 scripts/build_agent_files.py` and commit the result. It rewrites each page's `index.md`, `llms.txt` and the `<lastmod>` dates in `sitemap.xml`.

- **Markdown:** `Accept: text/markdown` on any page URL returns its `index.md`. Because the Worker now runs on page views, they count toward Workers request limits.
- **MCP:** read-only server at `/mcp` (`src/mcp.js`), advertised by `/.well-known/mcp/server-card.json`.
- **WebMCP:** `get_business_info` and `request_roof_inspection` are registered in `assets/app.js`. Bump the `?v=` query on the script tags when that file changes.
- **robots.txt:** `Content-Signal: search=yes, ai-input=yes, ai-train=no`.

## Files Included
- `wrangler.jsonc` — Cloudflare Workers Static Assets config
- `src/worker.js` — Edge Worker handling `POST /api/lead` (Resend / Web3Forms)
- `.assetsignore` — Keeps config, Worker source, and control files out of public assets
- `_headers` — Security headers & immutable caching for `/assets/*`
- `_redirects` — Legacy 301 path redirects (`/about`, `/contact`, `/appointments`, `/index.html`)
- `404.html` — Branded true-404 page for unmapped legacy URLs
- `robots.txt` — Allows `Mediapartners-Google`, `Google-Display-Ads-Bot`, `Googlebot`, and `*`
- `sitemap.xml` — All 37 canonical trailing-slash URLs + 51 geo-tagged `<image:image>` entries
