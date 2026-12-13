<?php

namespace App\Http\Controllers\Internal;

use App\Http\Controllers\Controller;
use App\Models\PlayHistory;
use App\Models\Track;
use Illuminate\Http\Request;

class PlayHistoryController extends Controller
{
    public function store(Request $request)
    {
        $secret = (string) config('bnetwork.internal_token');
        $header = (string) $request->header('X-BN-Internal-Token', '');
        if ($secret === '' || ! hash_equals($secret, $header)) {
            return response()->json(['error' => 'unauthorized'], 401);
        }

        $data = $request->validate([
            'provider' => ['nullable', 'string', 'max:32'],
            'provider_track_id' => ['required', 'string', 'max:64'],
            'title' => ['required', 'string', 'max:255'],
            'artist' => ['nullable', 'string', 'max:255'],
            'channel_title' => ['nullable', 'string', 'max:255'],
            'duration_sec' => ['nullable', 'integer', 'min:0'],
            'thumbnail_url' => ['nullable', 'string', 'max:512'],
            'source_url' => ['nullable', 'string', 'max:512'],
            'source' => ['nullable', 'string', 'max:32'],
            'requested_by' => ['nullable', 'string', 'max:255'],
            'party_code' => ['nullable', 'string', 'max:16'],
            'status' => ['nullable', 'in:played,failed,skipped'],
            'user_id' => ['nullable', 'integer'],
        ]);

        $track = Track::upsertFromProvider([
            'provider' => $data['provider'] ?? 'youtube',
            'provider_track_id' => $data['provider_track_id'],
            'title' => $data['title'],
            'artist' => $data['artist'] ?? null,
            'channel_title' => $data['channel_title'] ?? null,
            'duration_sec' => $data['duration_sec'] ?? null,
            'thumbnail_url' => $data['thumbnail_url'] ?? null,
            'source_url' => $data['source_url'] ?? null,
        ]);

        $row = PlayHistory::query()->create([
            'user_id' => $data['user_id'] ?? null,
            'track_id' => $track->id,
            'source' => $data['source'] ?? 'player',
            'requested_by' => $data['requested_by'] ?? null,
            'party_code' => $data['party_code'] ?? null,
            'status' => $data['status'] ?? 'played',
            'is_global' => true,
            'played_at' => now(),
        ]);

        return response()->json(['ok' => true, 'id' => $row->id]);
    }
}
