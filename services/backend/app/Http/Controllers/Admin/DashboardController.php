<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\PlayHistory;
use App\Models\User;
use App\Services\PlayerClient;

class DashboardController extends Controller
{
    public function __invoke(PlayerClient $player)
    {
        $health = $player->health();
        $search = $player->searchStatus();
        $playback = $player->state();

        return view('admin.dashboard', [
            'usersCount' => User::query()->count(),
            'activeUsers' => User::query()->where('is_active', true)->count(),
            'playsToday' => PlayHistory::query()->whereDate('played_at', today())->where('status', 'played')->count(),
            'health' => $health,
            'search' => $search,
            'playback' => $playback,
            'partyMaxConcurrent' => (int) AppSetting::getValue('party_max_concurrent', '1'),
            'preferredProvider' => (string) AppSetting::getValue('preferred_provider', 'youtube'),
            'spotifyClientId' => (string) AppSetting::getValue('spotify_client_id', ''),
            'spotifySecretMasked' => AppSetting::maskedSecret('spotify_client_secret'),
        ]);
    }
}
