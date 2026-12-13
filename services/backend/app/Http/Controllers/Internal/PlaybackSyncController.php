<?php

namespace App\Http\Controllers\Internal;

use App\Http\Controllers\Controller;
use App\Services\PartyService;
use App\Services\PlaybackQueueService;
use Illuminate\Http\Request;

class PlaybackSyncController extends Controller
{
    private function authorizeInternal(Request $request): ?\Illuminate\Http\JsonResponse
    {
        $secret = (string) config('bnetwork.internal_token');
        $header = (string) $request->header('X-BN-Internal-Token', '');
        if ($secret === '' || ! hash_equals($secret, $header)) {
            return response()->json(['error' => 'unauthorized'], 401);
        }

        return null;
    }

    /** Player boot / reconnect: pull Laravel snapshot. */
    public function snapshot(Request $request, PlaybackQueueService $queue, PartyService $party)
    {
        if ($deny = $this->authorizeInternal($request)) {
            return $deny;
        }

        return response()->json([
            'playback' => $queue->snapshot(),
            'party' => $party->publicState(),
            'partyActive' => (bool) $party->active(),
        ]);
    }

    /** Player finished / skipped / failed current track. */
    public function advance(Request $request, PlaybackQueueService $queue)
    {
        if ($deny = $this->authorizeInternal($request)) {
            return $deny;
        }
        $data = $request->validate([
            'reason' => ['nullable', 'in:ended,skipped,failed'],
            'itemId' => ['nullable', 'uuid'],
            'eventId' => ['nullable', 'string', 'max:64'],
        ]);

        // Idempotent-ish: optional eventId stored briefly in cache
        if (! empty($data['eventId'])) {
            $key = 'playback_event:'.$data['eventId'];
            if (cache()->has($key)) {
                return response()->json(['ok' => true, 'duplicate' => true, 'state' => $queue->snapshot()]);
            }
            cache()->put($key, 1, now()->addMinutes(10));
        }

        $result = $queue->advance($data['reason'] ?? 'ended', $data['itemId'] ?? null);

        return response()->json($result);
    }
}
