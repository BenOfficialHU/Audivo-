<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\PlayerClient;
use App\Services\SetupService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SetupWizardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['bnetwork.setup_token' => 'test-setup-token-xyz']);
        $this->app->instance(PlayerClient::class, new class extends PlayerClient
        {
            public function health(): array
            {
                return ['status' => 'ok', 'playerReady' => true];
            }

            public function audioDevices(): array
            {
                return [
                    'reachable' => true,
                    'alsaDevice' => 'plughw:CARD=PCH,DEV=0',
                    'devices' => [
                        ['id' => 'plughw:CARD=PCH,DEV=0', 'name' => 'PCH'],
                    ],
                ];
            }

            public function state(): array
            {
                return ['status' => 'idle', 'volume' => 40];
            }

            public function setVolume(int $volume): array
            {
                return ['ok' => true];
            }

            public function testYoutubeKey(string $apiKey): array
            {
                return ['ok' => true, 'message' => 'ok'];
            }

            public function pushRuntimeConfig(array $payload): array
            {
                return ['ok' => true];
            }
        });
    }

    public function test_setup_redirect_when_not_installed(): void
    {
        $this->get('/')->assertRedirect(route('setup.show'));
    }

    public function test_unlock_requires_token(): void
    {
        $this->postJson('/setup/unlock', ['setup_token' => 'wrong'])->assertForbidden();
        $this->postJson('/setup/unlock', ['setup_token' => 'test-setup-token-xyz'])->assertOk();
    }

    public function test_full_wizard_flow_and_lock(): void
    {
        $this->withSession([])->postJson('/setup/unlock', ['setup_token' => 'test-setup-token-xyz'])->assertOk();

        $this->withSession(['setup_unlocked' => true])
            ->getJson('/setup/checks')
            ->assertOk()
            ->assertJsonPath('ok', true);

        $this->withSession(['setup_unlocked' => true])
            ->postJson('/setup/admin', [
                'display_name' => 'Fő Admin',
                'email' => 'admin@example.com',
                'password' => 'secret123',
                'password_confirmation' => 'secret123',
            ])
            ->assertOk();

        $this->assertTrue(User::query()->where('email', 'admin@example.com')->exists());

        $this->withSession(['setup_unlocked' => true])
            ->postJson('/setup/general', [
                'app_name' => 'Audivo',
                'locale' => 'hu',
                'timezone' => 'Europe/Budapest',
                'app_url' => 'https://audivo.example.com',
                'theme' => 'audivo-dark',
            ])
            ->assertOk();

        $this->withSession(['setup_unlocked' => true])
            ->postJson('/setup/music', ['skip' => true])
            ->assertOk();

        $this->withSession(['setup_unlocked' => true])
            ->postJson('/setup/audio', [
                'alsa_device' => 'plughw:CARD=PCH,DEV=0',
                'player_name' => 'Audivo',
            ])
            ->assertOk();

        $this->withSession(['setup_unlocked' => true])
            ->postJson('/setup/finish')
            ->assertOk()
            ->assertJsonStructure(['redirect']);

        $this->assertTrue(app(SetupService::class)->isInstalled());

        // Wizard locked after install
        $this->get('/setup')->assertRedirect(route('home'));
        $this->postJson('/setup/unlock', ['setup_token' => 'test-setup-token-xyz'])
            ->assertStatus(409);

        // Cannot create second admin via setup
        $this->withSession(['setup_unlocked' => true])
            ->postJson('/setup/admin', [
                'display_name' => 'Másik',
                'email' => 'other@example.com',
                'password' => 'secret123',
                'password_confirmation' => 'secret123',
            ])
            ->assertStatus(409);
    }

    public function test_existing_admin_skips_wizard_without_flag(): void
    {
        User::factory()->create([
            'role' => User::ROLE_ADMIN,
            'is_active' => true,
            'email' => 'legacy@example.com',
        ]);
        $this->assertTrue(app(SetupService::class)->isInstalled());
        $this->get('/setup')->assertRedirect(route('home'));
    }
}
