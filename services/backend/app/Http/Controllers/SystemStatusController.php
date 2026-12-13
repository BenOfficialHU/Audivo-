<?php

namespace App\Http\Controllers;

use App\Services\PlayerClient;
use Illuminate\Support\Facades\DB;

class SystemStatusController extends Controller
{
    public function __invoke(PlayerClient $player)
    {
        $dbOk = true;
        try {
            DB::connection()->getPdo();
        } catch (\Throwable) {
            $dbOk = false;
        }

        return view('system.status', [
            'laravel' => ['status' => 'ok', 'version' => app()->version()],
            'database' => ['status' => $dbOk ? 'ok' : 'error'],
            'player' => $player->health(),
            'search' => $player->searchStatus(),
            'playback' => $player->state(),
            'metrics' => $player->metrics(),
            'airplay' => [
                'enabled' => (bool) config('bnetwork.airplay.enabled'),
                'name' => config('bnetwork.airplay.name'),
                'status' => config('bnetwork.airplay.enabled') ? 'configured' : 'disabled',
            ],
            'audio' => [
                'active' => collect(config('bnetwork.audio_outputs'))->firstWhere('id', config('bnetwork.active_audio_output')),
            ],
            'appVersion' => config('app.version', '0.2.0-dev'),
        ]);
    }
}
