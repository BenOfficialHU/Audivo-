<?php

$dir = dirname(__DIR__) . '/public/icons';
if (!is_dir($dir)) {
    mkdir($dir, 0777, true);
}
if (!function_exists('imagecreatetruecolor')) {
    // Minimal valid 1x1 PNG fallback written as binary via pack is overkill; skip.
    file_put_contents($dir.'/README.txt', "Enable GD to generate icons.\n");
    echo "no-gd\n";
    exit(0);
}
foreach ([192, 512] as $s) {
    $im = imagecreatetruecolor($s, $s);
    $bg = imagecolorallocate($im, 14, 17, 22);
    $fg = imagecolorallocate($im, 61, 156, 253);
    imagefilledrectangle($im, 0, 0, $s, $s, $bg);
    imagefilledellipse($im, (int) ($s / 2), (int) ($s / 2), (int) ($s * 0.55), (int) ($s * 0.55), $fg);
    imagepng($im, $dir.'/icon-'.$s.'.png');
    imagedestroy($im);
}
echo "icons-ok\n";
