<?php

namespace App\Http\Controllers;

use App\Services\PartyService;
use App\Services\PlaybackQueueService;
use App\Services\PlayerClient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class QueueController extends Controller
{
    public function state(PlaybackQueueService $queue, PlayerClient $player)
    {
        $live = $player->state();

        return response()->json(array_merge($queue->snapshot(), array_intersect_key($live, array_flip([
            'status', 'positionSec', 'durationSec', 'playerReady', 'connection', 'lastError', 'history',
        ]))));
    }

    public function store(Request $request, PlaybackQueueService $queue, PartyService $party)
    {
        $auth = $party->resolveToken($this->bearer($request));
        $active = $party->active();
        $partyActive = (bool) $active;
        $role = $auth['role'] ?? null;
        $user = $request->user() ?: Auth::guard('web')->user();

        // Public /api/queue without party token only for authenticated household sessions
        if (! $auth && ! $user && ! $request->is('player-api/*')) {
            // Allow if coming through player-api (auth middleware) — already has user
        }
        if (! $auth && ! $user) {
            return response()->json(['error' => 'unauthorized'], 401);
        }

        if ($role === 'guest' && $auth['guest'] && $active) {
            try {
                $result = $party->requestTrack($auth['guest'], $active, $request->all());

                return response()->json($result, ! empty($result['pending']) ? 202 : 200);
            } catch (\RuntimeException $e) {
                return response()->json(['error' => $e->getMessage()], 400);
            }
        }

        $addedBy = $request->input('addedBy');
        if (! $addedBy && $user) {
            $addedBy = $user->display_name ?: $user->name;
        }

        $result = $queue->add(
            array_merge($request->all(), ['addedBy' => $addedBy]),
            $role === 'host' ? 'host' : $role,
            $partyActive
        );

        if (! empty($result['error'])) {
            return response()->json($result, $result['status'] ?? 400);
        }

        return response()->json($result);
    }

    public function playlist(Request $request, PlaybackQueueService $queue, PlayerClient $player, PartyService $party)
    {
        $playlistId = (string) $request->input('playlistId', '');
        $placement = (string) $request->input('placement', 'end');
        $active = (bool) $party->active();
        $auth = $party->resolveToken($this->bearer($request));
        if ($active && ($auth['role'] ?? null) !== 'host' && in_array($placement, ['now', 'next'], true)) {
            $placement = 'end';
        }
        if ($playlistId === '') {
            return response()->json(['error' => 'playlistId_required'], 400);
        }

        try {
            $res = \Illuminate\Support\Facades\Http::timeout(20)
                ->get($player->baseUrl().'/api/playlist/'.$playlistId.'/tracks');
            $tracks = $res->json('tracks') ?? [];
            if (! is_array($tracks)) {
                $tracks = [];
            }
            $inputs = [];
            foreach ($tracks as $track) {
                $inputs[] = [
                    'videoId' => $track['providerTrackId'] ?? $track['videoId'] ?? null,
                    'title' => $track['title'] ?? null,
                    'artist' => $track['artist'] ?? null,
                    'channelTitle' => $track['channelTitle'] ?? null,
                    'durationSec' => $track['durationSec'] ?? null,
                    'thumbnailUrl' => $track['thumbnailUrl'] ?? null,
                    'provider' => $track['provider'] ?? 'youtube',
                    'addedBy' => $request->user()?->display_name ?: $request->user()?->name,
                ];
            }
            $result = $queue->addMany($inputs, $placement);

            return response()->json($result);
        } catch (\Throwable $e) {
            return response()->json(['error' => 'playlist_fetch_failed', 'message' => $e->getMessage()], 502);
        }
    }

    public function reorder(Request $request, PlaybackQueueService $queue, PartyService $party)
    {
        if ($party->active() && ($party->resolveToken($this->bearer($request))['role'] ?? null) !== 'host') {
            // Household may reorder when no host token? Keep open for logged-in users without party guest role
            $auth = $party->resolveToken($this->bearer($request));
            if (($auth['role'] ?? null) === 'guest') {
                return response()->json(['error' => 'forbidden'], 403);
            }
        }

        $ids = $request->input('orderedIds', $request->input('ids', []));
        $version = (int) $request->input('expectedVersion', $request->input('queueVersion', 0));
        $result = $queue->reorder(is_array($ids) ? $ids : [], $version);

        return response()->json($result, ! empty($result['ok']) ? 200 : 409);
    }

    public function destroy(string $id, PlaybackQueueService $queue, PartyService $party)
    {
        $auth = $party->resolveToken($this->bearer($request = request()));
        if ($party->active() && ($auth['role'] ?? null) === 'guest') {
            return response()->json(['error' => 'forbidden'], 403);
        }

        return response()->json($queue->remove($id));
    }

    public function clear(PlaybackQueueService $queue, PartyService $party)
    {
        $auth = $party->resolveToken($this->bearer(request()));
        if ($party->active() && ($auth['role'] ?? null) === 'guest') {
            return response()->json(['error' => 'forbidden'], 403);
        }

        return response()->json($queue->clear());
    }

    private function bearer(Request $request): ?string
    {
        $h = $request->header('Authorization', '');
        if (str_starts_with($h, 'Bearer ')) {
            return trim(substr($h, 7));
        }

        return $request->query('token');
    }
}
