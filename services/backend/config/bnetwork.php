<?php

return [
    // Display name — internal config key stays `bnetwork` for compatibility
    'name' => env('APP_NAME', 'Audivo'),
    'tagline' => 'Your server. Everyone\'s music.',
    'developer' => 'bendev',
    'player_url' => env('PLAYER_SERVICE_URL', 'http://127.0.0.1:3080'),
    'player_public_url' => env('PLAYER_PUBLIC_URL', env('PLAYER_SERVICE_URL', 'http://127.0.0.1:3080')),
    'registration_enabled' => (bool) env('BN_REGISTRATION_ENABLED', false),
    'timezone' => env('APP_TIMEZONE', 'Europe/Budapest'),
    'internal_token' => env('BN_INTERNAL_TOKEN', ''),
    /** One-time Portainer/setup wizard gate (empty = setup blocked). */
    'setup_token' => env('BN_SETUP_TOKEN', env('SETUP_TOKEN', '')),
    'active_audio_output' => env('BN_AUDIO_OUTPUT', 'kitchen'),
    'audio_outputs' => [
        [
            'id' => 'kitchen',
            'name' => env('AUDIVO_PLAYER_NAME', 'Audivo'),
            'host' => 'NAS',
            'card' => 'HDA Intel PCH',
            'device' => env('ALSA_DEVICE', 'plughw:CARD=PCH,DEV=0'),
            'jack' => '3.5mm',
            'docker_device' => '/dev/snd',
            'default_volume' => 40,
            'max_volume' => 100,
        ],
    ],
    'airplay' => [
        'enabled' => (bool) env('AIRPLAY_ENABLED', false),
        'name' => env('AIRPLAY_NAME', 'Audivo'),
    ],
    'hitster' => [
        'enabled' => (bool) env('HITSTER_MODE', false),
        'hide_metadata' => true,
    ],
];
