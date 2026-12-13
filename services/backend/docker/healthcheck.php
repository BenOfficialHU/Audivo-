<?php

/**
 * Backend container health: DB reachable + secrets present + PHP-FPM listening.
 * Exit 0 = healthy, 1 = unhealthy.
 */

declare(strict_types=1);

$secretsDir = getenv('SECRETS_DIR') ?: '/secrets';

if (! is_file($secretsDir.'/app.key') || ! is_readable($secretsDir.'/app.key')) {
    fwrite(STDERR, "health: missing app.key\n");
    exit(1);
}
if (! is_file($secretsDir.'/bn_internal_token') || ! is_readable($secretsDir.'/bn_internal_token')) {
    fwrite(STDERR, "health: missing bn_internal_token\n");
    exit(1);
}

$host = getenv('DB_HOST') ?: 'database';
$port = getenv('DB_PORT') ?: '3306';
$db = getenv('DB_DATABASE') ?: '';
$user = getenv('DB_USERNAME') ?: '';
$pass = getenv('DB_PASSWORD') ?: '';

try {
    $pdo = new PDO(
        sprintf('mysql:host=%s;port=%s;dbname=%s', $host, $port, $db),
        $user,
        $pass,
        [PDO::ATTR_TIMEOUT => 3, PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
    $pdo->query('SELECT 1');
} catch (Throwable $e) {
    fwrite(STDERR, 'health: db '.$e->getMessage()."\n");
    exit(1);
}

$fp = @fsockopen('127.0.0.1', 9000, $errno, $errstr, 2);
if ($fp === false) {
    fwrite(STDERR, "health: php-fpm not listening ($errno $errstr)\n");
    exit(1);
}
fclose($fp);

exit(0);
