<?php
declare(strict_types=1);

/**
 * All Season Roofing Contractor - Lead Submission Endpoint
 * Supports optional authenticated SMTP via untracked mail-config.php
 * (see mail-config.example.php), with PHP mail() fallback.
 *
 * Replace the default recipient address below if your business inbox differs.
 */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Method not allowed.']);
    exit;
}

// Allow requests from our own domain when an Origin header is present
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    $host = parse_url($origin, PHP_URL_HOST) ?: '';
    $allowedHosts = ['allseasonroofingflorida.com', 'www.allseasonroofingflorida.com'];
    if (!in_array(strtolower($host), $allowedHosts, true)) {
        http_response_code(403);
        echo json_encode(['ok' => false, 'error' => 'Origin not permitted.']);
        exit;
    }
}

$raw = file_get_contents('php://input');
$payload = [];
if (is_string($raw) && trim($raw) !== '') {
    $decoded = json_decode($raw, true);
    if (is_array($decoded)) {
        $payload = $decoded;
    }
}
if ($payload === [] && !empty($_POST)) {
    $payload = $_POST;
}

// Simple honeypot guard against bots
if (trim((string)($payload['website'] ?? '')) !== '') {
    http_response_code(200);
    echo json_encode(['ok' => true]);
    exit;
}

$cleanLine = static function ($value): string {
    $str = trim((string)$value);
    $str = str_replace(["\r", "\n", "\0"], ' ', $str);
    return preg_replace('/\s+/', ' ', $str) ?? '';
};

$name = $cleanLine($payload['name'] ?? '');
$email = $cleanLine($payload['email'] ?? '');
$phone = $cleanLine($payload['phone'] ?? '');
$service = $cleanLine($payload['service'] ?? '');
$area = $cleanLine($payload['area'] ?? '');
$preferredDate = $cleanLine($payload['preferred_date'] ?? '');
$scope = $cleanLine($payload['scope'] ?? 'Website Free Inspection Request');
$pageUrl = $cleanLine($payload['page_url'] ?? '');
$notes = trim(str_replace("\0", '', (string)($payload['notes'] ?? '')));

if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Please provide your name.']);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 180) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Please provide a valid email address.']);
    exit;
}

$phoneDigits = preg_replace('/\D+/', '', $phone) ?? '';
if (strlen($phoneDigits) < 7 || mb_strlen($phone) > 30) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Please provide a valid phone number.']);
    exit;
}

// Configure recipients here (or override in untracked mail-config.php via 'recipients' array)
$defaultFrom = 'info@allseasonroofingflorida.com';
$recipients = [
    'info@allseasonroofingflorida.com',
];

$configFile = __DIR__ . '/mail-config.php';
$cfg = null;
if (is_file($configFile)) {
    $loaded = require $configFile;
    if (is_array($loaded)) {
        $cfg = $loaded;
        if (!empty($cfg['recipients']) && is_array($cfg['recipients'])) {
            $recipients = array_values(array_filter(array_map('trim', $cfg['recipients'])));
        }
        if (!empty($cfg['from_email'])) {
            $defaultFrom = trim((string)$cfg['from_email']);
        }
    }
}

$topic = $service !== '' ? $service : $scope;
$subject = 'New Website Lead: ' . $topic . ' - ' . $name;

$lines = [
    'New Lead Submitted on allseasonroofingflorida.com',
    '=================================================',
    'Business: All Season Roofing Contractor',
    'Name: ' . $name,
    'Phone: ' . $phone,
    'Email: ' . $email,
    'Scope / Service: ' . $topic,
];
if ($area !== '') {
    $lines[] = 'Service Area: ' . $area;
}
if ($preferredDate !== '') {
    $lines[] = 'Preferred Inspection Time: ' . $preferredDate;
}
if ($notes !== '') {
    $lines[] = '';
    $lines[] = 'Project Details / Notes:';
    $lines[] = $notes;
}
if ($pageUrl !== '') {
    $lines[] = '';
    $lines[] = 'Submitted From: ' . $pageUrl;
}
$lines[] = 'Submitted At (UTC): ' . gmdate('Y-m-d H:i:s');

// Optional authenticated SMTP sender (Hostinger, Google Workspace, cPanel, etc.)
$smtpSend = static function (array $smtpCfg, array $toList, string $subj, string $plainBody, string $replyTo): array {
    $host = (string)($smtpCfg['smtp_host'] ?? 'smtp.hostinger.com');
    $port = (int)($smtpCfg['smtp_port'] ?? 465);
    $user = (string)($smtpCfg['smtp_user'] ?? '');
    $pass = (string)($smtpCfg['smtp_pass'] ?? '');
    if ($user === '' || $pass === '') {
        return [false, 'Missing SMTP credentials'];
    }

    $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true]]);
    $scheme = $port === 465 ? 'ssl' : 'tcp';
    $fp = @stream_socket_client("{$scheme}://{$host}:{$port}", $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
    if (!$fp) {
        return [false, "SMTP connect failed: {$errstr} ({$errno})"];
    }
    stream_set_timeout($fp, 15);

    $read = static function () use ($fp): string {
        $resp = '';
        while (($line = fgets($fp, 515)) !== false) {
            $resp .= $line;
            if (strlen($line) < 4 || $line[3] === ' ') {
                break;
            }
        }
        return $resp;
    };
    $cmd = static function (string $c, string $expect) use ($fp, $read): array {
        fwrite($fp, $c . "\r\n");
        $r = $read();
        return [strpos($r, $expect) === 0, trim($r)];
    };

    $greet = $read();
    if (strpos($greet, '220') !== 0) {
        fclose($fp);
        return [false, "SMTP greeting failed: {$greet}"];
    }

    $ehlo = $cmd('EHLO allseasonroofingflorida.com', '250');
    if (!$ehlo[0]) {
        fclose($fp);
        return [false, "SMTP EHLO failed: {$ehlo[1]}"];
    }

    if ($port === 587) {
        [$tlsOk, $tlsResp] = $cmd('STARTTLS', '220');
        if (!$tlsOk || !stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
            fclose($fp);
            return [false, "SMTP STARTTLS failed: {$tlsResp}"];
        }
        $ehlo = $cmd('EHLO allseasonroofingflorida.com', '250');
        if (!$ehlo[0]) {
            fclose($fp);
            return [false, "SMTP EHLO after TLS failed: {$ehlo[1]}"];
        }
    }

    foreach ([
        ['AUTH LOGIN', '334'],
        [base64_encode($user), '334'],
        [base64_encode($pass), '235'],
        ["MAIL FROM:<{$user}>", '250'],
    ] as [$c, $exp]) {
        [$ok, $resp] = $cmd($c, $exp);
        if (!$ok) {
            fclose($fp);
            return [false, "SMTP step failed ({$exp}): {$resp}"];
        }
    }

    foreach ($toList as $rcpt) {
        [$ok, $resp] = $cmd("RCPT TO:<{$rcpt}>", '250');
        if (!$ok) {
            fclose($fp);
            return [false, "SMTP RCPT failed for {$rcpt}: {$resp}"];
        }
    }

    [$ok, $resp] = $cmd('DATA', '354');
    if (!$ok) {
        fclose($fp);
        return [false, "SMTP DATA failed: {$resp}"];
    }

    $msg = implode("\r\n", [
        'Date: ' . date('r'),
        'From: All Season Roofing Contractor <' . $user . '>',
        'To: ' . implode(', ', $toList),
        'Reply-To: ' . $replyTo,
        'Subject: ' . $subj,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        '',
        preg_replace('/^\./m', '..', str_replace("\r\n", "\n", $plainBody)),
        '.',
    ]);

    fwrite($fp, str_replace("\n", "\r\n", str_replace("\r\n", "\n", $msg)) . "\r\n");
    $dataResp = $read();
    $cmd('QUIT', '221');
    fclose($fp);

    if (strpos($dataResp, '250') !== 0) {
        return [false, "SMTP send failed: {$dataResp}"];
    }
    return [true, ''];
};

if (is_array($cfg) && !empty($cfg['smtp_user']) && !empty($cfg['smtp_pass'])) {
    [$ok, $err] = $smtpSend($cfg, $recipients, $subject, implode("\r\n", $lines), $email);
    if ($ok) {
        http_response_code(200);
        echo json_encode(['ok' => true, 'transport' => 'smtp']);
        exit;
    }
    http_response_code(502);
    echo json_encode(['ok' => false, 'error' => 'Could not deliver message right now. Please call +1 954-515-8702.']);
    exit;
}

$body = implode("\n", $lines);
$headers = implode("\n", [
    'From: All Season Roofing Contractor <' . $defaultFrom . '>',
    'Reply-To: ' . $email,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'X-Mailer: PHP/' . phpversion(),
]);

$sentAll = true;
$lastErr = '';
foreach ($recipients as $rcpt) {
    $ok = @mail($rcpt, $subject, $body, $headers, '-f ' . $defaultFrom);
    if (!$ok) {
        $ok = @mail($rcpt, $subject, $body, $headers);
    }
    if (!$ok) {
        $sentAll = false;
        $errInfo = error_get_last();
        if (is_array($errInfo) && !empty($errInfo['message'])) {
            $lastErr = $errInfo['message'];
        }
    }
}

if (!$sentAll) {
    http_response_code(502);
    echo json_encode([
        'ok' => false,
        'error' => 'Mail server could not send automatically' . ($lastErr !== '' ? ' (' . $lastErr . ')' : '') . '. Please call +1 954-515-8702 during business hours (Mon–Fri 8 AM–6 PM, Sat 9 AM–3 PM).',
    ]);
    exit;
}

http_response_code(200);
echo json_encode(['ok' => true, 'transport' => 'php_mail']);
