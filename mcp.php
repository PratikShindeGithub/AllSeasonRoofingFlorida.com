<?php
// Minimal stateless MCP server (Streamable HTTP, JSON responses) at /mcp. Read-only on purpose.
// Keep the server info in step with .well-known/mcp/server-card.json.

$config = json_decode(<<<'JSON'
{
  "PROTOCOL_VERSIONS": [
    "2025-11-25",
    "2025-06-18",
    "2025-03-26"
  ],
  "SERVER_INFO": {
    "name": "all-season-roofing",
    "title": "All Season Roofing Contractor",
    "version": "1.0.0"
  },
  "BUSINESS": {
    "name": "All Season Roofing Contractor",
    "phone": "+1-954-515-8702",
    "email": "info@allseasonroofingflorida.com",
    "address": "3300 N Palm Aire Dr, Apt 403, Pompano Beach, FL 33069",
    "hours": "Mon-Fri 8 AM-6 PM, Sat 9 AM-3 PM (Eastern)",
    "serviceAreas": [
      "Pompano Beach",
      "Fort Lauderdale",
      "Deerfield Beach",
      "Boca Raton",
      "Lighthouse Point",
      "Coconut Creek",
      "Coral Springs",
      "Tamarac",
      "Broward County"
    ],
    "website": "https://allseasonroofingflorida.com/",
    "contactPage": "https://allseasonroofingflorida.com/contact-us/"
  },
  "TOOLS": [
    {
      "name": "get_business_info",
      "title": "Get business information",
      "description": "Contact details, address, opening hours and service areas of All Season Roofing Contractor.",
      "inputSchema": {
        "type": "object",
        "properties": {},
        "additionalProperties": false
      },
      "annotations": {
        "readOnlyHint": true
      }
    },
    {
      "name": "list_pages",
      "title": "List site pages",
      "description": "Index of the website's service, guide, calculator and policy pages with their URLs (llms.txt).",
      "inputSchema": {
        "type": "object",
        "properties": {},
        "additionalProperties": false
      },
      "annotations": {
        "readOnlyHint": true
      }
    },
    {
      "name": "read_page",
      "title": "Read a page",
      "description": "Return one page of the website as Markdown. Use list_pages to find paths.",
      "inputSchema": {
        "type": "object",
        "properties": {
          "path": {
            "type": "string",
            "description": "Site path, for example /tileroof/ or / for the homepage."
          }
        },
        "required": [
          "path"
        ],
        "additionalProperties": false
      },
      "annotations": {
        "readOnlyHint": true
      }
    }
  ]
}
JSON);

header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id');

function reply($body, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}
function fail($id, int $code, string $message, int $status = 200): void {
    reply(['jsonrpc' => '2.0', 'id' => $id, 'error' => ['code' => $code, 'message' => $message]], $status);
}
function ok($id, $result): void {
    reply(['jsonrpc' => '2.0', 'id' => $id, 'result' => $result]);
}
function text(string $value, bool $isError = false): array {
    return ['content' => [['type' => 'text', 'text' => $value]], 'isError' => $isError];
}

$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'OPTIONS') { http_response_code(204); exit; }
if ($method !== 'POST') { http_response_code(405); header('Allow: POST, OPTIONS'); exit; }

$msg = json_decode(file_get_contents('php://input', false, null, 0, 65536));
if (json_last_error() !== JSON_ERROR_NONE) fail(null, -32700, 'Parse error', 400);
if (!is_object($msg) || ($msg->jsonrpc ?? null) !== '2.0' || !is_string($msg->method ?? null)) {
    fail($msg->id ?? null, -32600, 'Invalid request', 400);
}
if (!property_exists($msg, 'id')) { http_response_code(202); exit; } // notification
$id = $msg->id;
$params = $msg->params ?? new stdClass();

switch ($msg->method) {
    case 'initialize':
        $asked = $params->protocolVersion ?? null;
        ok($id, [
            'protocolVersion' => in_array($asked, $config->PROTOCOL_VERSIONS, true) ? $asked : $config->PROTOCOL_VERSIONS[0],
            'capabilities' => ['tools' => new stdClass()],
            'serverInfo' => $config->SERVER_INFO,
        ]);
    case 'ping':
        ok($id, new stdClass());
    case 'tools/list':
        ok($id, ['tools' => $config->TOOLS]);
    case 'tools/call':
        $name = $params->name ?? null;
        if ($name === 'get_business_info') {
            ok($id, text(json_encode($config->BUSINESS, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)));
        }
        if ($name === 'list_pages') {
            ok($id, text(file_get_contents(__DIR__ . '/llms.txt')));
        }
        if ($name === 'read_page') {
            $path = $params->arguments->path ?? '';
            if (!is_string($path) || !preg_match('#^/(?:[a-z0-9-]+/)*$#D', $path)) {
                ok($id, text('path must look like / or /tileroof/ (lowercase, trailing slash).', true));
            }
            $file = __DIR__ . $path . 'index.md';
            ok($id, is_file($file) ? text(file_get_contents($file))
                                   : text("No page at $path. Use list_pages for valid paths.", true));
        }
        fail($id, -32602, 'Unknown tool');
    default:
        fail($id, -32601, 'Method not found');
}
