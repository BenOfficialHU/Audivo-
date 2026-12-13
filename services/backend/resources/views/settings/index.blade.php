@extends('layouts.app')
@section('title', __('Beállítások'))
@section('heading', __('Beállítások'))
@section('content')
<div class="grid lg:grid-cols-2 gap-6">
  <section class="card bg-base-200 shadow-sm">
    <div class="card-body gap-3">
      <h2 class="card-title text-base gap-2"><i class="fa-solid fa-user text-primary"></i> {{ __('Profil') }}</h2>
      <form method="post" action="{{ route('settings.profile') }}" class="space-y-3">@csrf
        <input name="name" value="{{ old('name', $user->name) }}" class="input input-bordered w-full" placeholder="{{ __('Név') }}">
        <input name="display_name" value="{{ old('display_name', $user->display_name) }}" class="input input-bordered w-full" placeholder="{{ __('Megjelenítési név') }}">
        <select name="locale" class="select select-bordered w-full">
          <option value="hu" @selected($user->locale==='hu')>Magyar</option>
          <option value="en" @selected($user->locale==='en')>English</option>
        </select>
        <label class="form-control">
          <span class="label-text">{{ __('Téma') }}</span>
          <select name="theme" class="select select-bordered w-full">
            <option value="audivo-dark" @selected(($user->theme ?? '') === 'audivo-dark' || ! in_array($user->theme, ['audivo-dark','audivo-light'], true))>Audivo Dark</option>
            <option value="audivo-light" @selected(($user->theme ?? '') === 'audivo-light')>Audivo Light</option>
          </select>
        </label>
        <button class="btn btn-primary btn-sm">{{ __('Mentés') }}</button>
      </form>
    </div>
  </section>

  <section class="card bg-base-200 shadow-sm">
    <div class="card-body gap-3">
      <h2 class="card-title text-base gap-2"><i class="fa-solid fa-key text-primary"></i> {{ __('Jelszó') }}</h2>
      <form method="post" action="{{ route('settings.password') }}" class="space-y-3">@csrf
        <input type="password" name="current_password" class="input input-bordered w-full" placeholder="{{ __('Jelenlegi jelszó') }}" required>
        <input type="password" name="password" class="input input-bordered w-full" placeholder="{{ __('Új jelszó') }}" required>
        <input type="password" name="password_confirmation" class="input input-bordered w-full" placeholder="{{ __('Új jelszó újra') }}" required>
        <button class="btn btn-primary btn-sm">{{ __('Jelszó módosítása') }}</button>
      </form>
    </div>
  </section>

  <section class="card bg-base-200 shadow-sm">
    <div class="card-body gap-3">
      <h2 class="card-title text-base gap-2"><i class="fa-solid fa-robot text-primary"></i> {{ __('Automatikus DJ') }}</h2>
      <p class="text-sm opacity-70">{{ __('Ha a várólista kiürül, a rendszer a kiválasztott forrásból folytatja. Vendégkérések elsőbbséget élveznek.') }}</p>
      @error('auto_dj')<p class="text-error text-sm">{{ $message }}</p>@enderror
      <form method="post" action="{{ route('settings.auto-dj') }}" class="space-y-3">@csrf
        <label class="label cursor-pointer justify-start gap-3">
          <input type="checkbox" name="enabled" value="1" class="toggle toggle-primary" @checked(!empty($autoDj['enabled']))>
          <span class="label-text">{{ __('Engedélyezve') }}</span>
        </label>
        <select name="source" class="select select-bordered w-full">
          <option value="history" @selected(($autoDj['source'] ?? '') === 'history')>{{ __('Lejátszási előzmények') }}</option>
          <option value="none" @selected(($autoDj['source'] ?? '') === 'none')>{{ __('Nincs (kikapcsolva)') }}</option>
        </select>
        <label class="label cursor-pointer justify-start gap-3">
          <input type="checkbox" name="shuffle" value="1" class="toggle toggle-primary" @checked(!empty($autoDj['shuffle']))>
          <span class="label-text">{{ __('Véletlenszerű sorrend') }}</span>
        </label>
        <p class="text-xs opacity-50">{{ __('Kedvencek / saját listák forrásként: következő mérföldkő (Laravel → player szinkron).') }}</p>
        <button class="btn btn-primary btn-sm">{{ __('Mentés') }}</button>
      </form>
    </div>
  </section>

  @if($user->isAdministrator())
  <section class="card bg-base-200 shadow-sm">
    <div class="card-body gap-3">
      <h2 class="card-title text-base gap-2"><i class="fa-brands fa-youtube text-primary"></i> YouTube</h2>
      <p class="text-sm opacity-70">{{ __('Mentett kulcs (maszkolt)') }}: {{ $youtubeKeyMasked ?: __('nincs mentve a Laravel DB-be') }}</p>
      <p class="text-xs opacity-50">{{ __('Player health') }}: {{ $playerHealth['status'] ?? '?' }} · {{ __('Kereső') }}: {{ !empty($searchStatus['configured']) ? 'OK' : 'nincs kulcs' }}</p>
      <form method="post" action="{{ route('settings.youtube') }}" class="flex flex-col sm:flex-row gap-2">@csrf
        <input type="password" name="youtube_api_key" class="input input-bordered flex-1" placeholder="{{ __('Új API-kulcs (nem jelenik meg újra teljesen)') }}" autocomplete="off">
        <button class="btn btn-primary btn-sm">{{ __('Titkosított mentés') }}</button>
      </form>
    </div>
  </section>
  @endif
</div>
@endsection
