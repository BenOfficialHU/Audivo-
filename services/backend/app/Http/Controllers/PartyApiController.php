<?php

namespace App\Http\Controllers;

use App\Services\PartyService;
use App\Services\PlayerClient;
use Illuminate\Http\Request;

class PartyApiController extends Controller
{
    public function show(PartyService $party)
    {
        return response()->json([
            'party' => $party->publicState(),
            'baseUrl' => rtrim((string) config('bnetwork.player_public_url', config('app.url')), '/'),
        ]);
    }

    public function store(Request $request, PartyService $party)
    {
        try {
            $result = $party->create($request->all());

            return response()->json($result, 201);
        } catch (\RuntimeException $e) {
            return response()->json(['error' => $e->getMessage()], 400);
        }
    }

    public function update(Request $request, PartyService $party)
    {
        $auth = $this->requireHost($request, $party);
        if ($auth instanceof \Illuminate\Http\JsonResponse) {
            return $auth;
        }
        $session = $auth['session'];
        $party->updateSettings($session, $request->all());

        return response()->json(['party' => $party->publicState($session->fresh())]);
    }

    public function close(Request $request, PartyService $party)
    {
        $auth = $this->requireHost($request, $party);
        if ($auth instanceof \Illuminate\Http\JsonResponse) {
            return $auth;
        }
        $party->close($auth['session']);

        return response()->json(['ok' => true, 'party' => null]);
    }

    public function join(Request $request, PartyService $party)
    {
        $data = $request->validate([
            'code' => ['required', 'string'],
            'displayName' => ['required', 'string', 'max:64'],
            'pin' => ['nullable', 'string', 'max:32'],
        ]);
        try {
            $result = $party->join($data['code'], $data['displayName'], $data['pin'] ?? null);

            return response()->json($result);
        } catch (\RuntimeException $e) {
            return response()->json(['error' => $e->getMessage()], 400);
        }
    }

    public function qr(Request $request, PartyService $party, PlayerClient $player)
    {
        $session = $party->active();
        if (! $session) {
            return response()->json(['error' => 'no_active_party'], 404);
        }
        $url = rtrim((string) config('bnetwork.player_public_url', config('app.url')), '/').$session->invite_path;
        // Prefer player QR endpoint if available; else SVG via simple ASCII fallback URL JSON
        try {
            $res = \Illuminate\Support\Facades\Http::timeout(5)->get($player->baseUrl().'/api/party/qr', [
                'token' => $request->bearerToken(),
            ]);
            if ($res->successful() && str_contains((string) $res->header('Content-Type'), 'image')) {
                return response($res->body(), 200, ['Content-Type' => $res->header('Content-Type')]);
            }
        } catch (\Throwable) {
            // fall through
        }

        return response()->json(['inviteUrl' => $url]);
    }

    public function kick(Request $request, PartyService $party)
    {
        $auth = $this->requireHost($request, $party);
        if ($auth instanceof \Illuminate\Http\JsonResponse) {
            return $auth;
        }
        $guestId = (string) $request->input('guestId', '');

        return response()->json($party->kick($auth['session'], $guestId, (bool) $request->input('ban', false)));
    }

    public function pauseRequests(Request $request, PartyService $party)
    {
        $auth = $this->requireHost($request, $party);
        if ($auth instanceof \Illuminate\Http\JsonResponse) {
            return $auth;
        }

        return response()->json($party->setRequestsPaused($auth['session'], (bool) $request->input('paused', true)));
    }

    public function approve(Request $request, string $id, PartyService $party)
    {
        $auth = $this->requireHost($request, $party);
        if ($auth instanceof \Illuminate\Http\JsonResponse) {
            return $auth;
        }
        try {
            return response()->json($party->approvePending($auth['session'], $id));
        } catch (\RuntimeException $e) {
            return response()->json(['error' => $e->getMessage()], 400);
        }
    }

    public function reject(Request $request, string $id, PartyService $party)
    {
        $auth = $this->requireHost($request, $party);
        if ($auth instanceof \Illuminate\Http\JsonResponse) {
            return $auth;
        }
        try {
            return response()->json($party->rejectPending($auth['session'], $id));
        } catch (\RuntimeException $e) {
            return response()->json(['error' => $e->getMessage()], 400);
        }
    }

    public function vote(Request $request, string $id, PartyService $party)
    {
        $auth = $party->resolveToken($this->bearer($request));
        if (! $auth || ($auth['role'] ?? null) !== 'guest' || ! $auth['guest']) {
            return response()->json(['error' => 'guest_required'], 403);
        }
        try {
            return response()->json($party->vote($auth['guest'], $auth['session'], $id));
        } catch (\RuntimeException $e) {
            return response()->json(['error' => $e->getMessage()], 400);
        }
    }

    private function requireHost(Request $request, PartyService $party): array|\Illuminate\Http\JsonResponse
    {
        $auth = $party->resolveToken($this->bearer($request));
        if (! $auth || ($auth['role'] ?? null) !== 'host') {
            return response()->json(['error' => 'host_required'], 403);
        }

        return $auth;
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
