<?php

namespace App\Http\Controllers;

use App\Models\AppSetting;
use App\Services\PlayerClient;
use Illuminate\Http\Request;

class HitsterController extends Controller
{
    public function index(PlayerClient $player)
    {
        $enabled = AppSetting::getValue('hitster_enabled') === '1'
            || (bool) config('bnetwork.hitster.enabled');
        $hideMeta = AppSetting::getValue('hitster_hide_metadata', '1') !== '0';
        $state = $player->state();

        return view('hitster.index', [
            'enabled' => $enabled,
            'hideMeta' => $hideMeta,
            'playback' => $state,
            'audioSource' => $state['audioSource'] ?? 'youtube',
        ]);
    }

    public function update(Request $request, PlayerClient $player)
    {
        $enabled = $request->boolean('enabled');
        AppSetting::setValue('hitster_enabled', $enabled ? '1' : '0');
        AppSetting::setValue('hitster_hide_metadata', $request->boolean('hide_metadata') ? '1' : '0');

        if ($enabled) {
            // Pause central YouTube playback; keep queue. Disable Auto-DJ while HITSTER is active.
            $player->setAutoDj(['enabled' => false, 'source' => 'none', 'shuffle' => true]);
            $player->pause();
        }

        return back()->with('status', $enabled
            ? __('HITSTER mód bekapcsolva. A várólista megmaradt; külső AirPlay forrás fogadható.')
            : __('HITSTER mód kikapcsolva.'));
    }
}
