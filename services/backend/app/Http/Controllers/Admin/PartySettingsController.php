<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Services\PlayerClient;
use Illuminate\Http\Request;

class PartySettingsController extends Controller
{
    public function update(Request $request, PlayerClient $player)
    {
        $data = $request->validate([
            'party_max_concurrent' => ['required', 'integer', 'min:0', 'max:20'],
            'preferred_provider' => ['required', 'in:youtube,spotify'],
        ]);

        AppSetting::setValue('party_max_concurrent', (string) $data['party_max_concurrent']);
        AppSetting::setValue('preferred_provider', $data['preferred_provider']);

        $sync = $player->pushRuntimeConfig([
            'partyMaxConcurrent' => (int) $data['party_max_concurrent'],
            'preferredProvider' => $data['preferred_provider'],
        ]);

        $msg = __('Party / szolgáltató beállítások mentve.');
        if (! empty($sync['error'])) {
            $msg .= ' '.__('Player sync figyelmeztetés').': '.$sync['error'];
        }

        return back()->with('status', $msg);
    }

    public function updateSpotify(Request $request, PlayerClient $player)
    {
        $data = $request->validate([
            'spotify_client_id' => ['nullable', 'string', 'max:255'],
            'spotify_client_secret' => ['nullable', 'string', 'max:255'],
        ]);

        if (! empty($data['spotify_client_id'])) {
            AppSetting::setValue('spotify_client_id', $data['spotify_client_id']);
        }
        if (! empty($data['spotify_client_secret'])) {
            AppSetting::setSecret('spotify_client_secret', $data['spotify_client_secret']);
        }

        $sync = $player->pushRuntimeConfig([
            'spotifyClientId' => AppSetting::getValue('spotify_client_id'),
            'spotifyClientSecret' => AppSetting::getSecret('spotify_client_secret'),
        ]);

        $msg = __('Spotify kereső kulcsok mentve (csak keresés – Connect lejátszás később).');
        if (! empty($sync['error'])) {
            $msg .= ' '.__('Player sync').': '.$sync['error'];
        }

        return back()->with('status', $msg);
    }
}
