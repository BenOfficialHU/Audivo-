<?php

namespace Tests\Feature;

use App\Models\AppSetting;
use App\Models\PlaybackState;
use App\Models\User;
use App\Services\PartyService;
use App\Services\PlaybackQueueService;
use App\Services\PlayerClient;
use App\Services\SetupService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlaybackControlAclTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        AppSetting::setValue(SetupService::SETTING_COMPLETED, '1');
        $this->app->instance(PlayerClient::class, new class extends PlayerClient
        {
            public function forwardControl(string $path, array $payload = []): array
            {
                return ['state' => ['status' => 'playing'], 'http_status' => 200];
            }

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

    public function test_unauthenticated_control_rejected(): void
    {
        $this->postJson('/player-api/control/pause')->assertUnauthorized();
    }

    public function test_member_blocked_during_active_party(): void
    {
        $party = $this->app->make(PartyService::class);
        $party->create(['name' => 'ACL Party']);

        $user = User::factory()->create(['role' => 'member', 'is_active' => true]);
        $res = $this->actingAs($user)->postJson('/player-api/control/pause');
        $res->assertForbidden();
        $res->assertJsonPath('error', 'party_host_control_only');
    }

    public function test_host_can_control_during_party(): void
    {
        $party = $this->app->make(PartyService::class);
        $created = $party->create(['name' => 'ACL Party']);
        $user = User::factory()->create(['role' => 'member', 'is_active' => true]);

        $res = $this->actingAs($user)
            ->withHeader('Authorization', 'Bearer '.$created['hostToken'])
            ->postJson('/player-api/control/pause');

        $res->assertOk();
        $res->assertJsonPath('state.status', 'playing');
    }

    public function test_member_can_control_without_party(): void
    {
        $user = User::factory()->create(['role' => 'member', 'is_active' => true]);
        $res = $this->actingAs($user)->postJson('/player-api/control/play');
        $res->assertOk();
    }

    public function test_advance_is_idempotent_by_event_id(): void
    {
        config(['bnetwork.internal_token' => 'test-internal-token']);
        $queue = $this->app->make(PlaybackQueueService::class);
        $queue->add(['videoId' => 'ddddddddddd', 'title' => 'A', 'placement' => 'now']);
        $queue->add(['videoId' => 'eeeeeeeeeee', 'title' => 'B', 'placement' => 'end']);
        $snap = $queue->snapshot();
        $id = $snap['current']['id'];

        $r1 = $this->withHeader('X-BN-Internal-Token', 'test-internal-token')
            ->postJson('/internal/playback/advance', [
                'reason' => 'ended',
                'itemId' => $id,
                'eventId' => $id.':ended',
            ]);
        $r1->assertOk();

        $r2 = $this->withHeader('X-BN-Internal-Token', 'test-internal-token')
            ->postJson('/internal/playback/advance', [
                'reason' => 'ended',
                'itemId' => $id,
                'eventId' => $id.':ended',
            ]);
        $r2->assertOk();
        $r2->assertJsonPath('duplicate', true);
    }

    public function test_party_close_revokes_guest_token(): void
    {
        $party = $this->app->make(PartyService::class);
        $created = $party->create(['name' => 'Close Party']);
        $joined = $party->join($created['code'], 'Vendég');
        $auth = $party->resolveToken($created['hostToken']);
        $party->close($auth['session']);

        $this->assertNull($party->resolveToken($joined['guestToken']));
        $this->assertNull($party->active());
    }
}
