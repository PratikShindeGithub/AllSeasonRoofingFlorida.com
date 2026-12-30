/**
 * Minimal stateless MCP server (Streamable HTTP, JSON responses) at /mcp.
 * Read-only on purpose: anonymous remote clients cannot submit leads.
 * Keep SERVER_INFO in step with .well-known/mcp/server-card.json.
 */

const SITE = "https://allseasonroofingflorida.com";
const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const SERVER_INFO = {
  name: "all-season-roofing",
  title: "All Season Roofing Contractor",
  version: "1.0.0",
};

const BUSINESS = {
  name: "All Season Roofing Contractor",
  phone: "+1-954-515-8702",
  email: "info@allseasonroofingflorida.com",
  address: "3300 N Palm Aire Dr, Apt 403, Pompano Beach, FL 33069",
  hours: "Mon-Fri 8 AM-6 PM, Sat 9 AM-3 PM (Eastern)",
  serviceAreas: [
    "Pompano Beach", "Fort Lauderdale", "Deerfield Beach", "Boca Raton",
    "Lighthouse Point", "Coconut Creek", "Coral Springs", "Tamarac", "Broward County",
  ],
  website: `${SITE}/`,
  contactPage: `${SITE}/contact-us/`,
};

const TOOLS = [
  {
    name: "get_business_info",
    title: "Get business information",
    description: "Contact details, address, opening hours and service areas of All Season Roofing Contractor.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "list_pages",
    title: "List site pages",
    description: "Index of the website's service, guide, calculator and policy pages with their URLs (llms.txt).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "read_page",
    title: "Read a page",
    description: "Return one page of the website as Markdown. Use list_pages to find paths.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Site path, for example /tileroof/ or / for the homepage." },
      },
      required: ["path"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
];

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id",
};

const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });
const rpcError = (id, code, message, status = 200) =>
  reply({ jsonrpc: "2.0", id, error: { code, message } }, status);

const text = (value, isError = false) => ({ content: [{ type: "text", text: value }], isError });

async function readAsset(env, request, path) {
  const res = await env.ASSETS.fetch(new Request(new URL(path, request.url)));
  return res.ok ? res.text() : null;
}

async function callTool(name, args, request, env) {
  if (name === "get_business_info") return text(JSON.stringify(BUSINESS, null, 2));
  if (name === "list_pages") {
    const index = await readAsset(env, request, "/llms.txt");
    return index ? text(index) : text("Page index unavailable.", true);
  }
  // read_page
  const path = String(args.path ?? "");
  if (!/^\/(?:[a-z0-9-]+\/)*$/.test(path)) {
    return text("path must look like / or /tileroof/ (lowercase, trailing slash).", true);
  }
  const page = await readAsset(env, request, `${path}index.md`);
  return page ? text(page) : text(`No page at ${path}. Use list_pages for valid paths.`, true);
}

export async function handleMcp(request, env) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: HEADERS });
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { ...HEADERS, Allow: "POST, OPTIONS" } });
  }

  let msg;
  try {
    msg = await request.json();
  } catch {
    return rpcError(null, -32700, "Parse error", 400);
  }
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return rpcError(msg?.id ?? null, -32600, "Invalid request", 400);
  }
  const { id, method, params = {} } = msg;
  if (id === undefined) return new Response(null, { status: 202, headers: HEADERS }); // notification

  const ok = (result) => reply({ jsonrpc: "2.0", id, result });

  switch (method) {
    case "initialize":
      return ok({
        protocolVersion: PROTOCOL_VERSIONS.includes(params?.protocolVersion)
          ? params.protocolVersion
          : PROTOCOL_VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      });
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS });
    case "tools/call":
      if (!TOOLS.some((t) => t.name === params?.name)) return rpcError(id, -32602, "Unknown tool");
      return ok(await callTool(params.name, params.arguments ?? {}, request, env));
    default:
      return rpcError(id, -32601, "Method not found");
  }
}
