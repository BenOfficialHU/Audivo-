<?php

namespace App\Http\Controllers;

use App\Models\PlaybackState;
use App\Services\PartyService;
use App\Services\PlayerClient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class PlaybackControlController extends Controller
{
    public function __construct(
        private readonly PartyService $party,
        private readonly PlayerClient $player
    ) {}

    public function play(Request $request)
    {
        return $this->dispatch($request, 'playback', '/api/control/play');
    }

    public function pause(Request $request)
    {
        return $this->dispatch($request, 'playback', '/api/control/pause');
    }

    public function stop(Request $request)
    {
        return $this->dispatch($request, 'playback', '/api/control/stop');
    }

    public function next(Request $request)
    {
        return $this->dispatch($request, 'skip', '/api/control/next');
    }

    public function previous(Request $request)
    {
        return $this->dispatch($request, 'skip', '/api/control/previous');
    }

    public function volume(Request $request)
    {
        $res = $this->dispatch($request, 'volume', '/api/control/volume', $request->only('volume'));
        if ($res->getStatusCode() < 400 && $request->has('volume')) {
            $state = PlaybackState::singleton();
            $state->volume = max(0, min(100, (int) $request->input('volume')));
            $state->save();
        }

        return $res;
    }

    public function mute(Request $request)
    {
        $res = $this->dispatch($request, 'volume', '/api/control/mute', $request->only('muted'));
        if ($res->getStatusCode() < 400 && $request->has('muted')) {
            $state = PlaybackState::singleton();
            $state->muted = (bool) $request->boolean('muted');
            $state->save();
        }

        return $res;
    }

    public function seek(Request $request)
    {
        return $this->dispatch($request, 'playback', '/api/control/seek', $request->only('seconds'));
    }

    public function repeat(Request $request)
    {
        $res = $this->dispatch($request, 'playback', '/api/control/repeat', $request->only('mode'));
        if ($res->getStatusCode() < 400 && $request->filled('mode')) {
            $state = PlaybackState::singleton();
            $state->repeat = (string) $request->input('mode');
            $state->save();
        }

        return $res;
    }

    public function shuffle(Request $request)
    {
        $res = $this->dispatch($request, 'playback', '/api/control/shuffle', [
            'enabled' => $request->boolean('enabled'),
        ]);
        if ($res->getStatusCode() < 400) {
            $state = PlaybackState::singleton();
            $state->shuffle = $request->boolean('enabled');
            $state->save();
        }

        return $res;
    }

    public function autoDj(Request $request)
    {
        $res = $this->dispatch($request, 'playback', '/api/control/auto-dj', $request->all());
        if ($res->getStatusCode() < 400) {
            $state = PlaybackState::singleton();
            $state->auto_dj = array_merge($state->auto_dj ?? [], $request->only(['enabled', 'source', 'shuffle']));
            $state->save();
        }

        return $res;
    }

    private function dispatch(Request $request, string $kind, string $playerPath, ?array $body = null)
    {
        $denied = $this->authorizeControl($request, $kind);
        if ($denied) {
            return $denied;
        }

        $payload = $body ?? $request->all();
        $result = $this->player->forwardControl($playerPath, $payload);
        if (! empty($result['error']) && empty($result['state'])) {
            return response()->json($result, $result['status'] ?? 502);
        }

        return response()->json($result, $result['http_status'] ?? 200);
    }

    private function authorizeControl(Request $request, string $kind)
    {
        $auth = $this->party->resolveToken($this->bearer($request));
        $user = $request->user() ?: Auth::guard('web')->user();
        $partyActive = (bool) $this->party->active();
        $perms = $this->party->permissions($auth, $partyActive);

        if (($auth['role'] ?? null) === 'guest') {
            return response()->json([
                'error' => 'guest_control_forbidden',
                'message' => 'Vendég nem vezérelheti a lejátszást.',
            ], 403);
        }

        if (! $auth && ! $user) {
            return response()->json(['error' => 'unauthorized'], 401);
        }

        $ok = match ($kind) {
            'volume' => $perms['canControlVolume'] ?? false,
            'skip' => $perms['canSkip'] ?? false,
            default => $perms['canControlPlayback'] ?? false,
        };

        if (! $ok) {
            return response()->json([
                'error' => 'party_host_control_only',
                'message' => $partyActive
                    ? 'Party alatt a lejátszást a házigazda vezérli.'
                    : 'Nincs jogosultság a vezérléshez.',
            ], 403);
        }

        return null;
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
