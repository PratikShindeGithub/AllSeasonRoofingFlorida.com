# All Season Roofing Contractor — `allseasonroofingflorida.com`

Static **HTML / CSS / Vanilla JS** website built for **All Season Roofing Contractor** (Pompano Beach, Florida) and ready for **Cloudflare Pages**.

## Cloudflare Pages Build Settings
- **Framework preset:** `None`
- **Build command:** *(leave empty)*
- **Build output directory:** `/`

## Expired Domain Setup (`www` + non-`www` & HTTP/HTTPS)
All 15 originally indexed URLs, the live Google Business Profile Appointments URL (`/roofingcontractorpompanobeach/`), and the homepage (`/`) are preserved verbatim using `<slug>/index.html` trailing-slash directories. All canonical tags, `sitemap.xml`, and JSON-LD point to `https://allseasonroofingflorida.com/.../`.

To ensure every indexed **`www`**, **`http://`**, and **non-`www`** variant consolidates cleanly with **301 redirects** (zero redirect loops on `*.pages.dev` previews):

1. Attach **both** custom domains in **Cloudflare Pages → Custom domains**:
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
5. Cloudflare Pages automatically serves `404.html` with a true HTTP `404` status for removed old URLs (preventing soft-404 errors).

## Lead Form Setup (`functions/api/lead.js`)
Forms post to **`POST /api/lead`** (Cloudflare Pages Function). Set **one** provider in **Cloudflare Pages → Settings → Environment variables** (Production + Preview):

- **Option A — Resend (recommended):**
  - `RESEND_API_KEY` *(secret)*
  - `LEAD_FROM_EMAIL` *(e.g. `All Season Roofing Contractor <noreply@allseasonroofingflorida.com>` once domain is verified in Resend)*
  - `LEAD_TO_EMAIL` *(optional; defaults to `info@allseasonroofingflorida.com`)*
- **Option B — Web3Forms:**
  - `WEB3FORMS_ACCESS_KEY` *(secret)*

Until an API key is configured, the form cleanly falls back to displaying a one-click `mailto:info@allseasonroofingflorida.com` link and `+1 954-515-8702`.

## Files Included
- `_headers` — Security headers & immutable caching for `/assets/*`
- `_redirects` — Legacy 301 path redirects (`/about`, `/contact`, `/appointments`, `/index.html`)
- `404.html` — Branded true-404 page for unmapped legacy URLs
- `robots.txt` — Allows `Mediapartners-Google`, `Google-Display-Ads-Bot`, `Googlebot`, and `*`
- `sitemap.xml` — All 37 canonical trailing-slash URLs + 51 geo-tagged `<image:image>` entries
- `functions/api/lead.js` — Cloudflare Pages Function handling lead form submissions
