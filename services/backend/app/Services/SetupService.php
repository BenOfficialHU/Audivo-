<?php

namespace App\Services;

use App\Models\AppSetting;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;

class SetupService
{
    public const SETTING_COMPLETED = 'setup_completed';

    public const SETTING_IN_PROGRESS = 'setup_in_progress';

    public function isInstalled(): bool
    {
        try {
            if (! Schema::hasTable('app_settings') || ! Schema::hasTable('users')) {
                return false;
            }
        } catch (\Throwable) {
            return false;
        }

        if (AppSetting::getValue(self::SETTING_COMPLETED) === '1') {
            return true;
        }

        // Mid-wizard: admin may already exist — keep installer open
        if (AppSetting::getValue(self::SETTING_IN_PROGRESS) === '1') {
            return false;
        }

        // Existing installs (pre-wizard) with an admin must not reopen setup
        return User::query()->where('role', User::ROLE_ADMIN)->where('is_active', true)->exists();
    }

    public function beginSetup(): void
    {
        AppSetting::setValue(self::SETTING_IN_PROGRESS, '1');
    }

    public function markInstalled(): void
    {
        AppSetting::setValue(self::SETTING_COMPLETED, '1');
        AppSetting::setValue('setup_completed_at', now()->toIso8601String());
        AppSetting::setValue(self::SETTING_IN_PROGRESS, '0');
    }

    public function setupTokenConfigured(): bool
    {
        return (string) config('bnetwork.setup_token', '') !== '';
    }

    public function validateSetupToken(?string $token): bool
    {
        $expected = (string) config('bnetwork.setup_token', '');
        if ($expected === '' || $token === null || $token === '') {
            return false;
        }

        return hash_equals($expected, $token);
    }

    /** @return array{ok:bool,checks:array<string,array{ok:bool,message:string}>} */
    public function systemChecks(PlayerClient $player): array
    {
        $checks = [];

        try {
            DB::connection()->getPdo();
            $checks['database'] = ['ok' => true, 'message' => 'Adatbázis elérhető'];
        } catch (\Throwable $e) {
            $checks['database'] = ['ok' => false, 'message' => 'DB hiba: '.$e->getMessage()];
        }

        $health = $player->health();
        $playerOk = ($health['status'] ?? '') === 'ok' || ! empty($health['playerReady']);
        $checks['player'] = [
            'ok' => $playerOk,
            'message' => $playerOk
                ? 'Player Service elérhető'
                : ('Player: '.($health['status'] ?? $health['error'] ?? 'nem elérhető')),
        ];

        $checks['websocket'] = [
            'ok' => $playerOk,
            'message' => $playerOk
                ? 'Socket.IO a playeren elérhető (ugyanaz a szolgáltatás)'
                : 'WebSocket a player nélkül nem ellenőrizhető',
        ];

        $storage = storage_path('app');
        $writable = File::isDirectory($storage) && is_writable($storage);
        $checks['storage'] = [
            'ok' => $writable,
            'message' => $writable ? 'Adatmappa írható' : 'storage/app nem írható',
        ];

        $audio = $player->audioDevices();
        $hasAudio = ! empty($audio['devices']) || ! empty($audio['alsaDevice']);
        // Soft: player up = proceed; empty ALSA list is a warning for non-NAS hosts
        $checks['audio'] = [
            'ok' => $playerOk,
            'message' => $hasAudio
                ? 'Hangkimenet / ALSA információ elérhető'
                : ($playerOk
                    ? 'Player elérhető; ALSA lista üres lehet Windows/dev alatt – NAS-on ellenőrizendő'
                    : ($audio['error'] ?? 'Hang nem ellenőrizhető')),
        ];

        // Hard requirements for continuing setup
        $ok = $checks['database']['ok'] && $checks['player']['ok'] && $checks['storage']['ok'];

        return ['ok' => $ok, 'checks' => $checks];
    }
}
