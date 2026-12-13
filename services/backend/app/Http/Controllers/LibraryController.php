<?php

namespace App\Http\Controllers;

use App\Models\Favorite;
use App\Models\PlayHistory;
use App\Models\Playlist;
use App\Models\PlaylistItem;
use App\Models\Track;
use Illuminate\Http\Request;

class LibraryController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $favoritesCount = Favorite::query()->where('user_id', $user->id)->count();
        $playlists = Playlist::query()->where('user_id', $user->id)->withCount('items')->latest()->get();

        return view('library.index', compact('favoritesCount', 'playlists'));
    }

    public function favorites(Request $request)
    {
        $sort = $request->string('sort', 'date')->toString();
        $q = Favorite::query()->with('track')->where('user_id', $request->user()->id);
        if ($sort === 'name') {
            $q->join('tracks', 'favorites.track_id', '=', 'tracks.id')
                ->orderBy('tracks.title')
                ->select('favorites.*');
        } elseif ($sort === 'artist') {
            $q->join('tracks', 'favorites.track_id', '=', 'tracks.id')
                ->orderBy('tracks.artist')
                ->select('favorites.*');
        } else {
            $q->latest();
        }
        $favorites = $q->paginate(40);

        return view('library.favorites', compact('favorites', 'sort'));
    }

    public function toggleFavorite(Request $request)
    {
        $data = $request->validate([
            'provider' => ['required', 'string'],
            'provider_track_id' => ['required', 'string'],
            'title' => ['required', 'string'],
            'artist' => ['nullable', 'string'],
            'channel_title' => ['nullable', 'string'],
            'duration_sec' => ['nullable', 'integer'],
            'thumbnail_url' => ['nullable', 'string'],
            'source_url' => ['nullable', 'string'],
        ]);

        $track = Track::upsertFromProvider($data);
        $existing = Favorite::query()
            ->where('user_id', $request->user()->id)
            ->where('track_id', $track->id)
            ->first();

        if ($existing) {
            $existing->delete();

            return response()->json(['favorited' => false, 'track_id' => $track->id]);
        }

        Favorite::query()->create([
            'user_id' => $request->user()->id,
            'track_id' => $track->id,
        ]);

        return response()->json(['favorited' => true, 'track_id' => $track->id]);
    }

    public function playlists(Request $request)
    {
        $playlists = Playlist::query()
            ->where('user_id', $request->user()->id)
            ->withCount('items')
            ->latest()
            ->get();

        return view('library.playlists', compact('playlists'));
    }

    public function storePlaylist(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:2000'],
            'is_public' => ['sometimes', 'boolean'],
        ]);

        $playlist = Playlist::query()->create([
            'user_id' => $request->user()->id,
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'is_public' => (bool) ($data['is_public'] ?? false),
        ]);

        return redirect()->route('library.playlists.show', $playlist);
    }

    public function showPlaylist(Request $request, Playlist $playlist)
    {
        abort_unless($playlist->user_id === $request->user()->id || $playlist->is_public, 403);
        $playlist->load(['items.track']);

        return view('library.playlist-show', compact('playlist'));
    }

    public function destroyPlaylist(Request $request, Playlist $playlist)
    {
        abort_unless($playlist->user_id === $request->user()->id, 403);
        $playlist->delete();

        return redirect()->route('library.playlists')->with('status', __('Lejátszási lista törölve.'));
    }

    public function addToPlaylist(Request $request, Playlist $playlist)
    {
        abort_unless($playlist->user_id === $request->user()->id, 403);
        $data = $request->validate([
            'provider' => ['required', 'string'],
            'provider_track_id' => ['required', 'string'],
            'title' => ['required', 'string'],
            'artist' => ['nullable', 'string'],
            'channel_title' => ['nullable', 'string'],
            'duration_sec' => ['nullable', 'integer'],
            'thumbnail_url' => ['nullable', 'string'],
            'source_url' => ['nullable', 'string'],
        ]);
        $track = Track::upsertFromProvider($data);
        $pos = (int) $playlist->items()->max('position') + 1;
        PlaylistItem::query()->firstOrCreate(
            ['playlist_id' => $playlist->id, 'track_id' => $track->id],
            ['position' => $pos]
        );

        return response()->json(['ok' => true]);
    }

    public function history(Request $request)
    {
        $history = PlayHistory::query()
            ->with('track')
            ->where('user_id', $request->user()->id)
            ->orderByDesc('played_at')
            ->paginate(40);

        return view('library.history', compact('history'));
    }

    public function clearHistory(Request $request)
    {
        PlayHistory::query()->where('user_id', $request->user()->id)->delete();

        return back()->with('status', __('Saját előzmények törölve.'));
    }
}
