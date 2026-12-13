<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\PlayerClient;
use Illuminate\Http\Request;

class AudioOutputController extends Controller
{
    public function index(PlayerClient $player)
    {
        $outputs = config('bnetwork.audio_outputs', []);
        $activeId = config('bnetwork.active_audio_output', 'kitchen');
        $health = $player->health();
        $state = $player->state();

        return view('admin.audio', [
            'outputs' => $outputs,
            'activeId' => $activeId,
            'playerHealth' => $health,
            'playback' => $state,
            'airplay' => [
                'configured' => (bool) config('bnetwork.airplay.enabled'),
                'name' => config('bnetwork.airplay.name'),
                'status' => 'unknown', // Docker health csak NAS-on mérhető
            ],
        ]);
    }

    public function testTone(Request $request, PlayerClient $player)
    {
        // Soft test: lower volume temporarily then restore — never auto-blast.
        $state = $player->state();
        $prev = (int) ($state['volume'] ?? 40);
        $safe = min(25, max(5, (int) $request->input('volume', 15)));
        $player->setVolume($safe);
        // No host-side speaker-test from web; document NAS manual test.
        $player->setVolume($prev);

        return back()->with('status', __('Teszthangerő beállítva :v%-ra, majd visszaállítva. Fizikai ALSA teszthang csak a NAS-on (manuális).', ['v' => $safe]));
    }
}
