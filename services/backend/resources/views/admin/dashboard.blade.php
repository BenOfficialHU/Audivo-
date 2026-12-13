@extends('layouts.app')
@section('title', __('Adminisztráció'))
@section('heading', __('Admin áttekintés'))
@section('content')
<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
  <div class="card bg-base-200 shadow-sm"><div class="card-body p-4"><p class="text-xs opacity-60">{{ __('Felhasználók') }}</p><p class="text-2xl font-semibold">{{ $usersCount }}</p></div></div>
  <div class="card bg-base-200 shadow-sm"><div class="card-body p-4"><p class="text-xs opacity-60">{{ __('Aktív fiókok') }}</p><p class="text-2xl font-semibold">{{ $activeUsers }}</p></div></div>
  <div class="card bg-base-200 shadow-sm"><div class="card-body p-4"><p class="text-xs opacity-60">{{ __('Mai lejátszások') }}</p><p class="text-2xl font-semibold">{{ $playsToday }}</p></div></div>
  <div class="card bg-base-200 shadow-sm"><div class="card-body p-4"><p class="text-xs opacity-60">{{ __('Player') }}</p><p class="text-2xl font-semibold">{{ $health['status'] ?? 'n/a' }}</p></div></div>
</div>

<div class="flex flex-wrap gap-2 mb-6">
  <a href="{{ route('admin.users') }}" class="btn btn-primary btn-sm gap-2"><i class="fa-solid fa-users"></i> {{ __('Felhasználók') }}</a>
  <a href="{{ route('admin.audio') }}" class="btn btn-ghost btn-sm gap-2"><i class="fa-solid fa-volume-high"></i> {{ __('Hangkimenetek') }}</a>
  <a href="{{ route('system.status') }}" class="btn btn-ghost btn-sm gap-2"><i class="fa-solid fa-heart-pulse"></i> {{ __('Rendszerállapot') }}</a>
  <a href="{{ route('settings') }}" class="btn btn-ghost btn-sm gap-2"><i class="fa-solid fa-gear"></i> {{ __('Beállítások') }}</a>
</div>

<p class="text-sm opacity-60 mb-6">{{ __('Lejátszás') }}: {{ $playback['status'] ?? '—' }} · {{ __('Kereső') }}: YT {{ !empty($search['configured']) ? 'OK' : 'nincs kulcs' }} · Spotify {{ !empty($search['spotifyConfigured']) ? 'OK' : 'nincs kulcs' }}</p>

<div class="grid lg:grid-cols-2 gap-6">
  <section class="card bg-base-200 shadow-sm">
    <div class="card-body gap-3">
      <h2 class="card-title text-base gap-2"><i class="fa-solid fa-users text-primary"></i> {{ __('Party szerverlimit') }}</h2>
      <p class="text-sm opacity-70">{{ __('Hány Party lehet egyszerre ezen a lejátszón. Jelenleg a motor egy aktív Partyt támogat (0 = tiltás, 1 = egy Party).') }}</p>
      <form method="post" action="{{ route('admin.party-settings') }}" class="space-y-3">@csrf
        <label class="form-control max-w-xs">
          <span class="label-text">{{ __('Max egyidejű Party') }}</span>
          <input type="number" name="party_max_concurrent" class="input input-bordered" min="0" max="20" value="{{ old('party_max_concurrent', $partyMaxConcurrent) }}" required>
        </label>
        <label class="form-control max-w-xs">
          <span class="label-text">{{ __('Alapértelmezett szolgáltató (duális találat)') }}</span>
          <select name="preferred_provider" class="select select-bordered">
            <option value="youtube" @selected($preferredProvider === 'youtube')>YouTube</option>
            <option value="spotify" @selected($preferredProvider === 'spotify')>Spotify</option>
          </select>
        </label>
        <button class="btn btn-primary btn-sm">{{ __('Mentés') }}</button>
      </form>
    </div>
  </section>

  <section class="card bg-base-200 shadow-sm">
    <div class="card-body gap-3">
      <h2 class="card-title text-base gap-2"><i class="fa-brands fa-spotify text-primary"></i> Spotify {{ __('keresés') }}</h2>
      <p class="text-sm opacity-70">{{ __('Client Credentials – csak keresés / album borítók. Központi lejátszás: Spotify Connect (librespot) később.') }}</p>
      <p class="text-xs opacity-50">{{ __('Mentett secret') }}: {{ $spotifySecretMasked ?: __('nincs') }}</p>
      <form method="post" action="{{ route('admin.spotify-settings') }}" class="space-y-3">@csrf
        <label class="form-control">
          <span class="label-text">Client ID</span>
          <input name="spotify_client_id" class="input input-bordered" value="{{ old('spotify_client_id', $spotifyClientId) }}" autocomplete="off" placeholder="Spotify Developer Dashboard">
        </label>
        <label class="form-control">
          <span class="label-text">Client Secret</span>
          <input type="password" name="spotify_client_secret" class="input input-bordered" autocomplete="off" placeholder="{{ __('Új secret (üres = változatlan)') }}">
        </label>
        <button class="btn btn-primary btn-sm">{{ __('Titkosított mentés + player sync') }}</button>
      </form>
    </div>
  </section>
</div>
@endsection
