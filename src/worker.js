/**
 * Cloudflare Worker — Static Assets + POST /api/lead
 *
 * Serves All Season Roofing Contractor (allseasonroofingflorida.com).
 * Static pages, images, _headers, _redirects, and 404.html are handled directly
 * by Cloudflare Workers Static Assets (zero Worker CPU on page views).
 * Only /api/* invokes this Worker (via assets.run_worker_first).
 *
 * Configure ONE email provider in Cloudflare Dashboard ->
 *   Workers & Pages -> <your worker> -> Settings -> Variables and Secrets:
 *
 *   Option A (Recommended): Resend API
 *     - RESEND_API_KEY       (secret)
 *     - LEAD_FROM_EMAIL      (optional, e.g. "All Season Roofing Contractor <noreply@allseasonroofingflorida.com>")
 *     - LEAD_TO_EMAIL        (optional, defaults to "info@allseasonroofingflorida.com")
 *
 *   Option B: Web3Forms API
 *     - WEB3FORMS_ACCESS_KEY (secret)
 *
 * If neither key is configured yet, returns 503 so the frontend cleanly shows
 * the mailto:info@allseasonroofingflorida.com + phone fallback.
 */

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store",
};

const jsonResp = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });

const cleanLine = (val, maxLen = 200) =>
  String(val ?? "")
    .replace(/[\r\n\0]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);

const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return (
      host === "allseasonroofingflorida.com" ||
      host === "www.allseasonroofingflorida.com" ||
      host.endsWith(".workers.dev") ||
      host.endsWith(".pages.dev") ||
      host === "localhost" ||
      host === "127.0.0.1"
    );
  } catch {
    return false;
  }
};

async function handleLeadPost(request, env) {
  const origin = request.headers.get("Origin") || "";
  if (!isAllowedOrigin(origin)) {
    return jsonResp({ ok: false, error: "Origin not permitted." }, 403);
  }

  let payload = {};
  try {
    const ct = (request.headers.get("Content-Type") || "").toLowerCase();
    if (ct.includes("application/json")) {
      payload = await request.json();
    } else if (ct.includes("form")) {
      const fd = await request.formData();
      payload = Object.fromEntries(fd.entries());
    } else {
      const text = await request.text();
      payload = text ? JSON.parse(text) : {};
    }
  } catch {
    return jsonResp({ ok: false, error: "Invalid request payload." }, 400);
  }

  // Honeypot guard against automated spam
  if (cleanLine(payload.website, 120) !== "") {
    return jsonResp({ ok: true });
  }

  const name = cleanLine(payload.name, 120);
  const email = cleanLine(payload.email, 180);
  const phone = cleanLine(payload.phone, 30);
  const service = cleanLine(payload.service, 160);
  const area = cleanLine(payload.area, 120);
  const preferredDate = cleanLine(payload.preferred_date, 120);
  const scope = cleanLine(payload.scope || "Website Free Inspection Request", 160);
  const pageUrl = cleanLine(payload.page_url, 300);
  const notes = String(payload.notes ?? "").replace(/\0/g, "").trim().slice(0, 2000);

  if (name.length < 2) {
    return jsonResp({ ok: false, error: "Please provide your full name." }, 400);
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResp({ ok: false, error: "Please provide a valid email address." }, 400);
  }

  const phoneDigits = phone.replace(/\D+/g, "");
  if (phoneDigits.length < 7) {
    return jsonResp({ ok: false, error: "Please provide a valid phone number." }, 400);
  }

  const toEmail = (env.LEAD_TO_EMAIL || "info@allseasonroofingflorida.com").trim();
  const fromEmail = (
    env.LEAD_FROM_EMAIL || "All Season Roofing Contractor <onboarding@resend.dev>"
  ).trim();
  const topic = service || scope;
  const subject = `New Website Lead: ${topic} - ${name}`;

  const lines = [
    "New Lead Submitted on allseasonroofingflorida.com",
    "=================================================",
    "Business: All Season Roofing Contractor",
    `Name: ${name}`,
    `Phone: ${phone}`,
    `Email: ${email}`,
    `Scope / Service: ${topic}`,
  ];
  if (area) lines.push(`Service Area: ${area}`);
  if (preferredDate) lines.push(`Preferred Inspection Window: ${preferredDate}`);
  if (notes) lines.push("", "Project Details / Notes:", notes);
  if (pageUrl) lines.push("", `Submitted From: ${pageUrl}`);
  lines.push(`Submitted At (UTC): ${new Date().toISOString()}`);
  const plainBody = lines.join("\n");

  // Option A: Resend Email API (recommended)
  if (env.RESEND_API_KEY) {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          reply_to: email,
          subject,
          text: plainBody,
        }),
      });
      if (r.ok) {
        return jsonResp({ ok: true, transport: "resend" });
      }
      return jsonResp(
        {
          ok: false,
          error:
            "Email delivery could not be completed right now. Please call +1 954-515-8702 or email info@allseasonroofingflorida.com.",
        },
        502
      );
    } catch {
      return jsonResp(
        {
          ok: false,
          error:
            "Temporary connection issue sending your request. Please call +1 954-515-8702 or email info@allseasonroofingflorida.com.",
        },
        502
      );
    }
  }

  // Option B: Web3Forms API
  if (env.WEB3FORMS_ACCESS_KEY) {
    try {
      const r = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: env.WEB3FORMS_ACCESS_KEY,
          subject,
          from_name: "All Season Roofing Website",
          replyto: email,
          name,
          email,
          phone,
          service: topic,
          area,
          preferred_date: preferredDate,
          message: plainBody,
        }),
      });
      const data = await r.json().catch(() => null);
      if (r.ok && data && data.success === true) {
        return jsonResp({ ok: true, transport: "web3forms" });
      }
      return jsonResp(
        {
          ok: false,
          error:
            "Email delivery could not be completed right now. Please call +1 954-515-8702 or email info@allseasonroofingflorida.com.",
        },
        502
      );
    } catch {
      return jsonResp(
        {
          ok: false,
          error:
            "Temporary connection issue sending your request. Please call +1 954-515-8702 or email info@allseasonroofingflorida.com.",
        },
        502
      );
    }
  }

  return jsonResp(
    {
      ok: false,
      error:
        "Online form email delivery is not yet configured. Please email info@allseasonroofingflorida.com or call +1 954-515-8702 (Mon–Fri 8 AM–6 PM, Sat 9 AM–3 PM).",
    },
    503
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/lead") {
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: JSON_HEADERS });
      }
      if (request.method === "POST") {
        return handleLeadPost(request, env);
      }
      return jsonResp({ ok: false, error: "Method not allowed." }, 405);
    }

    if (url.pathname.startsWith("/api/")) {
      return jsonResp({ ok: false, error: "Not found." }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
