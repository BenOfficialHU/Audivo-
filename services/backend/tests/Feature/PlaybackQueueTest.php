<?php

namespace Tests\Feature;

use App\Models\AppSetting;
use App\Models\PlaybackState;
use App\Models\User;
use App\Services\PlaybackQueueService;
use App\Services\PlayerClient;
use App\Services\SetupService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlaybackQueueTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        AppSetting::setValue(SetupService::SETTING_COMPLETED, '1');
        $this->app->instance(PlayerClient::class, new class extends PlayerClient
        {
            public function pushPlaybackSync(array $payload): array
            {
                return ['ok' => true, 'state' => $payload];
            }

            public function state(): array
            {
                return ['status' => 'idle', 'playerReady' => true, 'positionSec' => 0];
            }
        });
        if (! PlaybackState::query()->find(1)) {
            PlaybackState::query()->create([
                'id' => 1,
                'queue_version' => 1,
                'volume' => 40,
                'muted' => false,
                'repeat' => 'off',
                'shuffle' => false,
                'auto_dj' => ['enabled' => false, 'source' => 'history', 'shuffle' => false],
                'audio_output' => 'kitchen',
            ]);
        }
    }

    public function test_add_queue_items(): void
    {
        $svc = $this->app->make(PlaybackQueueService::class);
        $a = $svc->add([
            'videoId' => 'dQw4w9WgXcQ',
            'title' => 'Track A',
            'placement' => 'end',
        ]);
        $this->assertArrayHasKey('item', $a);

        $svc->add([
            'videoId' => 'aaaaaaaaaaa',
            'title' => 'Track B',
            'placement' => 'end',
        ]);

        $snap = $svc->snapshot();
        $this->assertNotNull($snap['current']);
        $this->assertCount(1, $snap['queue']);
        $this->assertSame('laravel', $snap['sourceOfTruth']);
    }

    public function test_authenticated_queue_endpoint(): void
    {
        $user = User::factory()->create([
            'role' => 'member',
            'is_active' => true,
        ]);

        $res = $this->actingAs($user)->postJson('/player-api/queue', [
            'videoId' => 'bbbbbbbbbbb',
            'title' => 'Hello',
            'placement' => 'now',
        ]);

        $res->assertOk();
        $res->assertJsonPath('item.videoId', 'bbbbbbbbbbb');
    }
}
