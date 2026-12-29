<?php
/**
 * Copy this file to mail-config.php (which is gitignored) on your hosting server
 * to enable authenticated SMTP delivery from send-lead.php.
 */

return [
    'smtp_host'  => 'smtp.hostinger.com',
    'smtp_port'  => 465, // 465 (SSL) or 587 (STARTTLS)
    'smtp_user'  => 'info@allseasonroofingflorida.com',
    'smtp_pass'  => 'REPLACE_WITH_SMTP_PASSWORD',
    'from_email' => 'info@allseasonroofingflorida.com',
    'recipients' => [
        'info@allseasonroofingflorida.com',
    ],
];
