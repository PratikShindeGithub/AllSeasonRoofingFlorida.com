<?php
// POST /api/lead: emails website inspection requests using Hostinger's PHP mail().
// LEAD_FROM must be an address on this domain; create it in hPanel > Emails.
const LEAD_TO = 'info@allseasonroofingflorida.com';
const LEAD_FROM = 'info@allseasonroofingflorida.com';
const CONTACT = 'Please call +1 954-515-8702 or email info@allseasonroofingflorida.com.';

header('Cache-Control: no-store');

function reply(array $body, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body);
    exit;
}
function clean($value, int $max): string {
    if (!is_scalar($value)) return '';
    $value = trim(preg_replace('/\s+/', ' ', str_replace("\0", ' ', (string) $value)));
    return mb_substr(mb_scrub($value, 'UTF-8'), 0, $max, 'UTF-8');
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') reply(['ok' => false, 'error' => 'Method not allowed.'], 405);

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !in_array(strtolower((string) parse_url($origin, PHP_URL_HOST)),
        ['allseasonroofingflorida.com', 'www.allseasonroofingflorida.com', 'localhost', '127.0.0.1'], true)) {
    reply(['ok' => false, 'error' => 'Origin not permitted.'], 403);
}

$data = $_POST ?: json_decode(file_get_contents('php://input', false, null, 0, 65536), true);
if (!is_array($data)) reply(['ok' => false, 'error' => 'Invalid request payload.'], 400);

// Honeypot: pretend success to bots.
if (clean($data['website'] ?? '', 120) !== '') reply(['ok' => true]);

$name  = clean($data['name'] ?? '', 120);
$email = clean($data['email'] ?? '', 180);
$phone = clean($data['phone'] ?? '', 30);
if (mb_strlen($name) < 2) reply(['ok' => false, 'error' => 'Please provide your full name.'], 400);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) reply(['ok' => false, 'error' => 'Please provide a valid email address.'], 400);
if (strlen(preg_replace('/\D+/', '', $phone)) < 7) reply(['ok' => false, 'error' => 'Please provide a valid phone number.'], 400);

$topic = clean($data['service'] ?? '', 160) ?: clean($data['scope'] ?? 'Website Free Inspection Request', 160);
$lines = [
    'New Lead Submitted on allseasonroofingflorida.com',
    '=================================================',
    "Name: $name",
    "Phone: $phone",
    "Email: $email",
    "Scope / Service: $topic",
];
if ($area = clean($data['area'] ?? '', 120)) $lines[] = "Service Area: $area";
if ($date = clean($data['preferred_date'] ?? '', 120)) $lines[] = "Preferred Inspection Window: $date";
$notes = is_scalar($data['notes'] ?? '') ? mb_substr(trim(str_replace("\0", '', (string) ($data['notes'] ?? ''))), 0, 2000, 'UTF-8') : '';
if ($notes !== '') array_push($lines, '', 'Project Details / Notes:', $notes);
if ($page = clean($data['page_url'] ?? '', 300)) array_push($lines, '', "Submitted From: $page");
$lines[] = 'Submitted At (UTC): ' . gmdate('c');

$sent = mail(
    LEAD_TO,
    '=?UTF-8?B?' . base64_encode("New Website Lead: $topic - $name") . '?=',
    str_replace("\n", "\r\n", str_replace("\r", '', implode("\n", $lines))),
    [
        'From' => 'All Season Roofing Website <' . LEAD_FROM . '>',
        'Reply-To' => $email,
        'MIME-Version' => '1.0',
        'Content-Type' => 'text/plain; charset=UTF-8',
        'Content-Transfer-Encoding' => '8bit',
    ],
    '-f' . LEAD_FROM
);
if (!$sent) reply(['ok' => false, 'error' => 'Email delivery could not be completed right now. ' . CONTACT], 502);
reply(['ok' => true]);
