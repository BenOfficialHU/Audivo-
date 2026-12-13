<?php

namespace App\Http\Controllers;

use App\Models\AppSetting;
use App\Models\User;
use App\Services\PlayerClient;
use App\Services\SetupService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;

class SetupController extends Controller
{
    public function __construct(private readonly SetupService $setup) {}

    public function show()
    {
        if ($this->setup->isInstalled()) {
            return redirect()->route('home');
        }

        return view('setup.wizard', [
            'tokenRequired' => $this->setup->setupTokenConfigured(),
            'appName' => config('bnetwork.name', 'Audivo'),
        ]);
    }

    public function unlock(Request $request)
    {
        if ($this->setup->isInstalled()) {
            return response()->json(['error' => 'already_installed'], 409);
        }
        $token = (string) $request->input('setup_token', '');
        if (! $this->setup->validateSetupToken($token)) {
            return response()->json(['error' => 'invalid_setup_token', 'message' => 'Érvénytelen telepítési kulcs.'], 403);
        }
        $this->setup->beginSetup();
        $request->session()->put('setup_unlocked', true);

        return response()->json(['ok' => true]);
    }

    public function checks(Request $request, PlayerClient $player)
    {
        if ($deny = $this->guard($request)) {
            return $deny;
        }

        return response()->json($this->setup->systemChecks($player));
    }

    public function createAdmin(Request $request)
    {
        if ($deny = $this->guard($request)) {
            return $deny;
        }
        if (User::query()->where('role', User::ROLE_ADMIN)->exists()) {
            return response()->json(['error' => 'admin_exists', 'message' => 'Már van adminisztrátor.'], 409);
        }

        $data = $request->validate([
            'display_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);

        $user = User::query()->create([
            'name' => $data['display_name'],
            'display_name' => $data['display_name'],
            'email' => $data['email'],
            'password' => Hash::make($data['password']),
            'role' => User::ROLE_ADMIN,
            'is_active' => true,
        ]);
        $request->session()->put('setup_admin_id', $user->id);

        return response()->json(['ok' => true, 'user_id' => $user->id]);
    }

    public function saveGeneral(Request $request)
    {
        if ($deny = $this->guard($request)) {
            return $deny;
        }
        $data = $request->validate([
            'app_name' => ['required', 'string', 'max:120'],
            'locale' => ['required', 'in:hu,en'],
            'timezone' => ['required', 'timezone'],
            'app_url' => ['required', 'url', 'max:255'],
            'theme' => ['required', 'in:audivo-dark,audivo-light'],
        ]);

        AppSetting::setValue('app_name', $data['app_name']);
        AppSetting::setValue('locale', $data['locale']);
        AppSetting::setValue('timezone', $data['timezone']);
        AppSetting::setValue('app_url', $data['app_url']);
        AppSetting::setValue('theme', $data['theme']);
        $request->session()->put('setup_general', $data);

        return response()->json(['ok' => true]);
    }

    public function saveMusic(Request $request, PlayerClient $player)
    {
        if ($deny = $this->guard($request)) {
            return $deny;
        }
        $data = $request->validate([
            'youtube_api_key' => ['nullable', 'string', 'max:255'],
            'skip' => ['sometimes', 'boolean'],
            'test' => ['sometimes', 'boolean'],
        ]);

        if (! empty($data['skip'])) {
            return response()->json(['ok' => true, 'skipped' => true]);
        }

        $key = trim((string) ($data['youtube_api_key'] ?? ''));
        if ($key === '') {
            return response()->json(['error' => 'key_required', 'message' => 'Add meg a kulcsot, vagy ugord át.'], 422);
        }

        if (! empty($data['test'])) {
            $probe = $player->testYoutubeKey($key);
            if (! $probe['ok']) {
                return response()->json(['ok' => false, 'probe' => $probe], 422);
            }
        }

        AppSetting::setSecret('youtube_api_key', $key);
        $player->pushRuntimeConfig(['youtubeApiKey' => $key]);

        return response()->json(['ok' => true]);
    }

    public function saveAudio(Request $request, PlayerClient $player)
    {
        if ($deny = $this->guard($request)) {
            return $deny;
        }
        $data = $request->validate([
            'alsa_device' => ['nullable', 'string', 'max:120'],
            'player_name' => ['nullable', 'string', 'max:120'],
            'test_tone' => ['sometimes', 'boolean'],
        ]);

        if (! empty($data['alsa_device'])) {
            AppSetting::setValue('alsa_device', $data['alsa_device']);
        }
        if (! empty($data['player_name'])) {
            AppSetting::setValue('player_name', $data['player_name']);
        }

        if (! empty($data['test_tone'])) {
            $state = $player->state();
            $prev = (int) ($state['volume'] ?? 40);
            $player->setVolume(12);
            $player->setVolume($prev);
        }

        $devices = $player->audioDevices();

        return response()->json(['ok' => true, 'devices' => $devices]);
    }

    public function audioDevices(Request $request, PlayerClient $player)
    {
        if ($deny = $this->guard($request)) {
            return $deny;
        }

        return response()->json($player->audioDevices());
    }

    public function finish(Request $request)
    {
        if ($deny = $this->guard($request)) {
            return $deny;
        }
        if ($this->setup->isInstalled()) {
            return response()->json(['error' => 'already_installed'], 409);
        }
        if (! User::query()->where('role', User::ROLE_ADMIN)->exists()) {
            return response()->json(['error' => 'admin_required', 'message' => 'Előbb hozd létre a SuperAdmin fiókot.'], 422);
        }

        $this->setup->markInstalled();
        $request->session()->forget(['setup_unlocked', 'setup_admin_id', 'setup_general']);

        $adminId = User::query()->where('role', User::ROLE_ADMIN)->orderBy('id')->value('id');
        if ($adminId) {
            Auth::loginUsingId($adminId, true);
        }

        return response()->json(['ok' => true, 'redirect' => route('home')]);
    }

    private function guard(Request $request)
    {
        if ($this->setup->isInstalled()) {
            return response()->json(['error' => 'already_installed'], 409);
        }
        if (! $this->setup->setupTokenConfigured()) {
            return response()->json([
                'error' => 'setup_token_missing',
                'message' => 'Állítsd be a BN_SETUP_TOKEN környezeti változót a Portainer stackben.',
            ], 503);
        }
        if (! $request->session()->get('setup_unlocked')) {
            return response()->json(['error' => 'setup_locked'], 403);
        }

        return null;
    }
}
