<?php

namespace App\Http\Controllers;

use App\Models\Favorite;
use App\Models\PlayHistory;
use App\Models\Playlist;
use App\Services\PartyService;
use App\Services\PlayerClient;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class HomeController extends Controller
{
    public function __invoke(Request $request, PlayerClient $player, PartyService $party)
    {
        $user = $request->user();
        $hour = Carbon::now(config('bnetwork.timezone'))->hour;
        $greeting = $hour < 12 ? __('Jó reggelt') : ($hour < 18 ? __('Jó napot') : __('Jó estét'));

        $recent = PlayHistory::query()
            ->with('track')
            ->where('user_id', $user->id)
            ->where('status', 'played')
            ->orderByDesc('played_at')
            ->limit(12)
            ->get();

        $frequent = PlayHistory::query()
            ->selectRaw('track_id, COUNT(*) as plays')
            ->where('user_id', $user->id)
            ->where('status', 'played')
            ->groupBy('track_id')
            ->orderByDesc('plays')
            ->limit(8)
            ->with('track')
            ->get();

        $favorites = Favorite::query()
            ->with('track')
            ->where('user_id', $user->id)
            ->latest()
            ->limit(8)
            ->get();

        $playlists = Playlist::query()
            ->where('user_id', $user->id)
            ->latest()
            ->limit(8)
            ->get();

        $playback = $player->state();
        $partyActive = (bool) $party->active();

        return view('home', compact(
            'greeting', 'user', 'recent', 'frequent', 'favorites', 'playlists', 'playback', 'partyActive'
        ));
    }
}
