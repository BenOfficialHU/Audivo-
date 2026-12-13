<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class PlayerClient
{
    public function baseUrl(): string
    {
        return rtrim((string) config('bnetwork.player_url', 'http://127.0.0.1:3080'), '/');
    }

    public function publicUrl(): string
    {
        return rtrim((string) config('bnetwork.player_public_url', $this->baseUrl()), '/');
    }

    public function health(): array
    {
        try {
            $res = Http::timeout(3)->get($this->baseUrl().'/health');

            return $res->json() ?? ['status' => 'unreachable'];
        } catch (\Throwable $e) {
            Log::warning('player_health_failed', ['error' => $e->getMessage()]);

            return ['status' => 'unreachable', 'error' => $e->getMessage()];
        }
    }

    public function state(): array
    {
        try {
            return Http::timeout(3)->get($this->baseUrl().'/api/state')->json() ?? [];
        } catch (\Throwable) {
            return [];
        }
    }

    public function searchStatus(): array
    {
        try {
            return Http::timeout(3)->get($this->baseUrl().'/api/search/status')->json() ?? [];
        } catch (\Throwable) {
            return ['configured' => false];
        }
    }

    public function setAutoDj(array $settings): array
    {
        try {
            $res = Http::timeout(5)->post($this->baseUrl().'/api/control/auto-dj', $settings);

            return $res->json() ?? [];
        } catch (\Throwable $e) {
            Log::warning('player_auto_dj_failed', ['error' => $e->getMessage()]);

            return ['error' => $e->getMessage()];
        }
    }

    public function setVolume(int $volume): array
    {
        try {
            $res = Http::timeout(3)->post($this->baseUrl().'/api/control/volume', [
                'volume' => max(0, min(100, $volume)),
            ]);

            return $res->json() ?? [];
        } catch (\Throwable $e) {
            return ['error' => $e->getMessage()];
        }
    }

    public function pause(): array
    {
        try {
            return Http::timeout(3)->post($this->baseUrl().'/api/control/pause')->json() ?? [];
        } catch (\Throwable $e) {
            return ['error' => $e->getMessage()];
        }
    }

    public function metrics(): array
    {
        try {
            return Http::timeout(3)->get($this->baseUrl().'/api/metrics')->json() ?? [];
        } catch (\Throwable) {
            return [];
        }
    }

    public function audioDevices(): array
    {
        try {
            $res = Http::timeout(5)->get($this->baseUrl().'/api/audio/devices');

            return $res->json() ?? ['reachable' => $res->successful()];
        } catch (\Throwable $e) {
            return ['reachable' => false, 'error' => $e->getMessage(), 'devices' => []];
        }
    }

    public function testYoutubeKey(string $apiKey): array
    {
        try {
            $url = 'https://www.googleapis.com/youtube/v3/search?'.http_build_query([
                'part' => 'snippet',
                'q' => 'test',
                'type' => 'video',
                'maxResults' => 1,
                'key' => $apiKey,
            ]);
            $yt = Http::timeout(10)->get($url);
            if ($yt->successful()) {
                return ['ok' => true, 'message' => 'YouTube Data API válaszolt'];
            }

            return [
                'ok' => false,
                'message' => 'YouTube API hiba: HTTP '.$yt->status(),
                'body' => $yt->json(),
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'message' => $e->getMessage()];
        }
    }

    /** Push runtime config to player (party max, Spotify search keys, preferred provider). */
    public function pushRuntimeConfig(array $payload): array
    {
        return $this->internalPost('/api/runtime-config', $payload);
    }

    /** Push queue/current snapshot — Laravel is source of truth. */
    public function pushPlaybackSync(array $payload): array
    {
        return $this->internalPost('/api/sync/playback', $payload);
    }

    /** Push party public state for Socket.IO broadcast. */
    public function pushPartySync(array $payload): array
    {
        return $this->internalPost('/api/sync/party', $payload);
    }

    /** Authenticated control forward (Laravel already checked ACL). */
    public function forwardControl(string $path, array $payload = []): array
    {
        $out = $this->internalPost($path, $payload);
        if (isset($out['_http_status'])) {
            $out['http_status'] = $out['_http_status'];
            unset($out['_http_status']);
        }

        return $out;
    }

    private function internalPost(string $path, array $payload): array
    {
        try {
            $headers = [];
            $token = (string) config('bnetwork.internal_token');
            if ($token !== '') {
                $headers['X-BN-Internal-Token'] = $token;
            }
            $res = Http::timeout(8)->withHeaders($headers)->post($this->baseUrl().$path, $payload);
            $json = $res->json() ?? [];
            if (! is_array($json)) {
                $json = [];
            }
            if (! $res->successful()) {
                return array_merge($json, [
                    'error' => $json['error'] ?? 'player_control_failed',
                    'status' => $res->status(),
                    '_http_status' => $res->status(),
                ]);
            }
            $json['_http_status'] = $res->status();

            return $json;
        } catch (\Throwable $e) {
            Log::warning('player_internal_post_failed', ['path' => $path, 'error' => $e->getMessage()]);

            return ['error' => $e->getMessage(), 'status' => 502];
        }
    }
}
