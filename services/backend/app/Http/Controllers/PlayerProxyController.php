<?php

namespace App\Http\Controllers;

use App\Services\PlayerClient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class PlayerProxyController extends Controller
{
    public function search(Request $request, PlayerClient $player)
    {
        return $this->forwardGet($player->baseUrl().'/api/search', $request->query());
    }

    public function searchStatus(PlayerClient $player, \App\Services\PartyService $party)
    {
        $res = $this->forwardGet($player->baseUrl().'/api/search/status');
        $data = $res->getData(true);
        if (is_array($data)) {
            $data['partyActive'] = (bool) $party->active();
            $auth = $party->resolveToken(null);
            $data['permissions'] = $party->permissions($auth, $data['partyActive']);
            $res->setData($data);
        }

        return $res;
    }

    public function state(PlayerClient $player)
    {
        return response()->json($player->state());
    }

    public function queue(Request $request, PlayerClient $player)
    {
        return $this->forwardPost($player->baseUrl().'/api/queue', $request->all());
    }

    public function queueReorder(Request $request, PlayerClient $player)
    {
        try {
            $res = Http::timeout(8)->asJson()->patch($player->baseUrl().'/api/queue/reorder', $request->all());

            return response()->json($res->json() ?? [], $res->status());
        } catch (\Throwable $e) {
            Log::warning('player_proxy_reorder_failed', ['error' => $e->getMessage()]);

            return response()->json(['error' => 'player_unreachable'], 502);
        }
    }

    public function queueRemove(string $id, PlayerClient $player)
    {
        try {
            $res = Http::timeout(8)->delete($player->baseUrl().'/api/queue/'.$id);

            return response()->json($res->json() ?? [], $res->status());
        } catch (\Throwable $e) {
            Log::warning('player_proxy_delete_failed', ['error' => $e->getMessage()]);

            return response()->json(['error' => 'player_unreachable'], 502);
        }
    }

    public function playlistQueue(Request $request, PlayerClient $player)
    {
        return $this->forwardPost($player->baseUrl().'/api/queue/playlist', $request->all());
    }

    public function queueClear(PlayerClient $player)
    {
        return $this->forwardPost($player->baseUrl().'/api/queue/clear', []);
    }

    private function forwardGet(string $url, array $query = [])
    {
        try {
            $res = Http::timeout(12)->get($url, $query);

            return response()->json($res->json() ?? [], $res->status());
        } catch (\Throwable $e) {
            Log::warning('player_proxy_get_failed', ['url' => $url, 'error' => $e->getMessage()]);

            return response()->json(['error' => 'player_unreachable', 'message' => __('A player szolgáltatás nem érhető el.')], 502);
        }
    }

    private function forwardPost(string $url, array $body)
    {
        try {
            $res = Http::timeout(15)->asJson()->post($url, $body);

            return response()->json($res->json() ?? [], $res->status());
        } catch (\Throwable $e) {
            Log::warning('player_proxy_post_failed', ['url' => $url, 'error' => $e->getMessage()]);

            return response()->json(['error' => 'player_unreachable', 'message' => __('A player szolgáltatás nem érhető el.')], 502);
        }
    }
}
