<?php

namespace App\Http\Controllers;

use App\Models\AppSetting;
use App\Services\PlayerClient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class SettingsController extends Controller
{
    public function index(Request $request, PlayerClient $player)
    {
        $state = $player->state();

        return view('settings.index', [
            'user' => $request->user(),
            'playerHealth' => $player->health(),
            'searchStatus' => $player->searchStatus(),
            'youtubeKeyMasked' => AppSetting::maskedSecret('youtube_api_key'),
            'autoDj' => $state['autoDj'] ?? ['enabled' => false, 'source' => 'history', 'shuffle' => true],
        ]);
    }

    public function updateProfile(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'display_name' => ['nullable', 'string', 'max:255'],
            'locale' => ['required', 'in:hu,en'],
            'theme' => ['nullable', 'in:audivo-dark,audivo-light'],
        ]);
        if (empty($data['theme'])) {
            $data['theme'] = 'audivo-dark';
        }
        $request->user()->update($data);

        return back()->with('status', __('Profil mentve.'));
    }

    public function updatePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);
        if (! Hash::check($data['current_password'], $request->user()->password)) {
            return back()->withErrors(['current_password' => __('Hibás jelenlegi jelszó.')]);
        }
        $request->user()->update(['password' => Hash::make($data['password'])]);

        return back()->with('status', __('Jelszó frissítve.'));
    }

    public function updateYoutubeKey(Request $request)
    {
        abort_unless($request->user()->isAdministrator(), 403);
        $data = $request->validate([
            'youtube_api_key' => ['nullable', 'string', 'max:256'],
        ]);
        if (! empty($data['youtube_api_key'])) {
            AppSetting::setSecret('youtube_api_key', $data['youtube_api_key']);
        }

        return back()->with('status', __('YouTube API-kulcs mentve (titkosítva). Állítsd be a player .env-ben is, amíg nincs automatikus szinkron.'));
    }

    public function updateAutoDj(Request $request, PlayerClient $player)
    {
        abort_unless($request->user()->isAdministrator() || $request->user()->isMember(), 403);
        $data = $request->validate([
            'enabled' => ['nullable', 'boolean'],
            'source' => ['required', 'in:history,none'],
            'shuffle' => ['nullable', 'boolean'],
        ]);
        $result = $player->setAutoDj([
            'enabled' => $request->boolean('enabled'),
            'source' => $data['source'],
            'shuffle' => $request->boolean('shuffle'),
        ]);
        if (! empty($result['error'])) {
            return back()->withErrors(['auto_dj' => __('A player nem érhető el.')]);
        }

        return back()->with('status', __('Automatikus DJ mentve.'));
    }
}
