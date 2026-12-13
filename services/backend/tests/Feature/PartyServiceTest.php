<?php

namespace Tests\Feature;

use App\Models\AppSetting;
use App\Models\PlaybackState;
use App\Services\PartyService;
use App\Services\PlaybackQueueService;
use App\Services\PlayerClient;
use App\Services\SetupService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PartyServiceTest extends TestCase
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

            public function pushPartySync(array $payload): array
            {
                return ['ok' => true];
            }

            public function state(): array
            {
                return ['status' => 'idle', 'playerReady' => true];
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

    public function test_create_join_and_request_track(): void
    {
        /** @var PartyService $party */
        $party = $this->app->make(PartyService::class);
        $created = $party->create(['name' => 'Teszt Party', 'approvalMode' => 'auto']);
        $this->assertArrayHasKey('hostToken', $created);
        $this->assertNotEmpty($created['code']);

        $joined = $party->join($created['code'], 'Vendég Anna');
        $this->assertArrayHasKey('guestToken', $joined);

        $auth = $party->resolveToken($joined['guestToken']);
        $this->assertSame('guest', $auth['role']);

        $req = $party->requestTrack($auth['guest'], $auth['session'], [
            'videoId' => 'ccccccccccc',
            'title' => 'Party Track',
        ]);
        $this->assertFalse($req['pending'] ?? false);

        $snap = $this->app->make(PlaybackQueueService::class)->snapshot();
        $this->assertTrue(
            ($snap['current']['videoId'] ?? null) === 'ccccccccccc'
            || collect($snap['queue'])->contains(fn ($q) => ($q['videoId'] ?? null) === 'ccccccccccc')
        );
    }

    public function test_party_limit(): void
    {
        \App\Models\AppSetting::setValue('party_max_concurrent', '0');
        $party = $this->app->make(PartyService::class);
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('party_disabled');
        $party->create(['name' => 'X']);
    }
}
