<?php

use App\Http\Controllers\Admin\AudioOutputController;
use App\Http\Controllers\Admin\DashboardController as AdminDashboard;
use App\Http\Controllers\Admin\PartySettingsController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\HitsterController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\Internal\PlayHistoryController;
use App\Http\Controllers\Internal\PlaybackSyncController;
use App\Http\Controllers\LibraryController;
use App\Http\Controllers\PartyApiController;
use App\Http\Controllers\PlaybackControlController;
use App\Http\Controllers\PlayerProxyController;
use App\Http\Controllers\QueueController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\SetupController;
use App\Http\Controllers\SystemStatusController;
use Illuminate\Support\Facades\Route;

Route::get('/setup', [SetupController::class, 'show'])->name('setup.show');
Route::post('/setup/unlock', [SetupController::class, 'unlock'])->name('setup.unlock');
Route::get('/setup/checks', [SetupController::class, 'checks'])->name('setup.checks');
Route::post('/setup/admin', [SetupController::class, 'createAdmin'])->name('setup.admin');
Route::post('/setup/general', [SetupController::class, 'saveGeneral'])->name('setup.general');
Route::post('/setup/music', [SetupController::class, 'saveMusic'])->name('setup.music');
Route::get('/setup/audio/devices', [SetupController::class, 'audioDevices'])->name('setup.audio.devices');
Route::post('/setup/audio', [SetupController::class, 'saveAudio'])->name('setup.audio');
Route::post('/setup/finish', [SetupController::class, 'finish'])->name('setup.finish');

Route::get('/login', [LoginController::class, 'show'])->name('login')->middleware('guest');
Route::post('/login', [LoginController::class, 'login'])->middleware('guest');
Route::post('/logout', [LoginController::class, 'logout'])->name('logout')->middleware('auth');

Route::post('/internal/play-history', [PlayHistoryController::class, 'store'])
    ->name('internal.play-history');
Route::get('/internal/playback/snapshot', [PlaybackSyncController::class, 'snapshot'])
    ->name('internal.playback.snapshot');
Route::post('/internal/playback/advance', [PlaybackSyncController::class, 'advance'])
    ->name('internal.playback.advance');

// Party guest / public API (Bearer party token; no Laravel login)
Route::post('/api/party/join', [PartyApiController::class, 'join'])->name('api.party.join');
Route::get('/api/party', [PartyApiController::class, 'show'])->name('api.party.show');
Route::post('/api/party/pending/{id}/vote', [PartyApiController::class, 'vote'])->name('api.party.vote');
Route::get('/api/state', [QueueController::class, 'state'])->name('api.state');
Route::post('/api/queue', [QueueController::class, 'store'])->name('api.queue');
Route::get('/party/{code}', function (string $code) {
    return view('party.guest', ['code' => strtoupper($code)]);
})->where('code', '[A-Za-z0-9]{4,12}')->name('party.guest');

Route::middleware(['auth'])->group(function () {
    Route::get('/', HomeController::class)->name('home');
    Route::view('/search', 'search.index')->name('search');
    Route::view('/queue', 'queue.index')->name('queue');
    Route::view('/party', 'party.index')->name('party');
    Route::view('/now-playing', 'player.now-playing')->name('now-playing');
    Route::get('/hitster', [HitsterController::class, 'index'])->name('hitster');
    Route::post('/hitster', [HitsterController::class, 'update'])->name('hitster.update');

    // Search still proxied to player; queue/state owned by Laravel (SoT)
    Route::prefix('player-api')->name('player-api.')->group(function () {
        Route::get('/search', [PlayerProxyController::class, 'search'])->name('search');
        Route::get('/search/status', [PlayerProxyController::class, 'searchStatus'])->name('search-status');
        Route::get('/state', [QueueController::class, 'state'])->name('state');
        Route::post('/queue', [QueueController::class, 'store'])->name('queue');
        Route::post('/queue/playlist', [QueueController::class, 'playlist'])->name('queue.playlist');
        Route::post('/queue/reorder', [QueueController::class, 'reorder'])->name('queue.reorder');
        Route::post('/queue/clear', [QueueController::class, 'clear'])->name('queue.clear');
        Route::delete('/queue/{id}', [QueueController::class, 'destroy'])->name('queue.remove');

        Route::post('/control/play', [PlaybackControlController::class, 'play'])->name('control.play');
        Route::post('/control/pause', [PlaybackControlController::class, 'pause'])->name('control.pause');
        Route::post('/control/stop', [PlaybackControlController::class, 'stop'])->name('control.stop');
        Route::post('/control/next', [PlaybackControlController::class, 'next'])->name('control.next');
        Route::post('/control/previous', [PlaybackControlController::class, 'previous'])->name('control.previous');
        Route::post('/control/volume', [PlaybackControlController::class, 'volume'])->name('control.volume');
        Route::post('/control/mute', [PlaybackControlController::class, 'mute'])->name('control.mute');
        Route::post('/control/seek', [PlaybackControlController::class, 'seek'])->name('control.seek');
        Route::post('/control/repeat', [PlaybackControlController::class, 'repeat'])->name('control.repeat');
        Route::post('/control/shuffle', [PlaybackControlController::class, 'shuffle'])->name('control.shuffle');
        Route::post('/control/auto-dj', [PlaybackControlController::class, 'autoDj'])->name('control.auto-dj');
    });

    Route::prefix('api/party')->name('api.party.')->group(function () {
        Route::post('/', [PartyApiController::class, 'store'])->name('store');
        Route::patch('/', [PartyApiController::class, 'update'])->name('update');
        Route::post('/close', [PartyApiController::class, 'close'])->name('close');
        Route::get('/qr', [PartyApiController::class, 'qr'])->name('qr');
        Route::post('/kick', [PartyApiController::class, 'kick'])->name('kick');
        Route::post('/requests/pause', [PartyApiController::class, 'pauseRequests'])->name('pause');
        Route::post('/pending/{id}/approve', [PartyApiController::class, 'approve'])->name('approve');
        Route::post('/pending/{id}/reject', [PartyApiController::class, 'reject'])->name('reject');
    });

    Route::get('/library', [LibraryController::class, 'index'])->name('library');
    Route::get('/library/favorites', [LibraryController::class, 'favorites'])->name('library.favorites');
    Route::post('/library/favorites/toggle', [LibraryController::class, 'toggleFavorite'])->name('library.favorites.toggle');
    Route::get('/library/playlists', [LibraryController::class, 'playlists'])->name('library.playlists');
    Route::post('/library/playlists', [LibraryController::class, 'storePlaylist'])->name('library.playlists.store');
    Route::get('/library/playlists/{playlist}', [LibraryController::class, 'showPlaylist'])->name('library.playlists.show');
    Route::delete('/library/playlists/{playlist}', [LibraryController::class, 'destroyPlaylist'])->name('library.playlists.destroy');
    Route::post('/library/playlists/{playlist}/items', [LibraryController::class, 'addToPlaylist'])->name('library.playlists.items');
    Route::get('/library/history', [LibraryController::class, 'history'])->name('library.history');
    Route::delete('/library/history', [LibraryController::class, 'clearHistory'])->name('library.history.clear');

    Route::view('/about', 'about.index')->name('about');
    Route::get('/settings', [SettingsController::class, 'index'])->name('settings');
    Route::post('/settings/profile', [SettingsController::class, 'updateProfile'])->name('settings.profile');
    Route::post('/settings/password', [SettingsController::class, 'updatePassword'])->name('settings.password');
    Route::post('/settings/youtube-key', [SettingsController::class, 'updateYoutubeKey'])->name('settings.youtube');
    Route::post('/settings/auto-dj', [SettingsController::class, 'updateAutoDj'])->name('settings.auto-dj');

    Route::get('/system/status', SystemStatusController::class)->name('system.status')->middleware('role:administrator');

    Route::middleware('role:administrator')->prefix('admin')->name('admin.')->group(function () {
        Route::get('/', AdminDashboard::class)->name('dashboard');
        Route::get('/users', [UserController::class, 'index'])->name('users');
        Route::post('/users', [UserController::class, 'store'])->name('users.store');
        Route::post('/users/{user}/deactivate', [UserController::class, 'deactivate'])->name('users.deactivate');
        Route::post('/users/{user}/activate', [UserController::class, 'activate'])->name('users.activate');
        Route::get('/audio', [AudioOutputController::class, 'index'])->name('audio');
        Route::post('/audio/test-tone', [AudioOutputController::class, 'testTone'])->name('audio.test');
        Route::post('/party-settings', [PartySettingsController::class, 'update'])->name('party-settings');
        Route::post('/spotify-settings', [PartySettingsController::class, 'updateSpotify'])->name('spotify-settings');
    });
});
