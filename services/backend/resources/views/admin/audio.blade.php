@extends('layouts.app')
@section('title', __('Hangkimenetek'))
@section('heading', __('Hangkimenetek'))
@section('content')
<div class="space-y-6 max-w-3xl">
  <section class="rounded-2xl border border-white/5 bg-base-200/40 p-5">
    <h2 class="font-medium mb-3 flex items-center gap-2"><i class="fa-solid fa-volume-high"></i> {{ __('Elérhető kimenetek') }}</h2>
    <div class="overflow-x-auto">
      <table class="table table-sm">
        <thead>
          <tr>
            <th>{{ __('Név') }}</th>
            <th>ALSA</th>
            <th>{{ __('Állapot') }}</th>
          </tr>
        </thead>
        <tbody>
          @foreach($outputs as $out)
            <tr class="{{ ($out['id'] ?? '') === $activeId ? 'bg-primary/10' : '' }}">
              <td>
                <p class="font-medium">{{ $out['name'] }}</p>
                <p class="text-xs opacity-60">{{ $out['host'] ?? '' }} · {{ $out['jack'] ?? '' }}</p>
              </td>
              <td class="font-mono text-xs">{{ $out['device'] ?? '—' }}</td>
              <td>
                @if(($out['id'] ?? '') === $activeId)
                  <span class="badge badge-success badge-sm">{{ __('Aktív') }}</span>
                @else
                  <span class="badge badge-ghost badge-sm">{{ __('Inaktív') }}</span>
                @endif
              </td>
            </tr>
          @endforeach
        </tbody>
      </table>
    </div>
    <p class="text-xs opacity-50 mt-3">{{ __('Player') }}: {{ $playerHealth['status'] ?? '?' }} · {{ __('Lejátszás') }}: {{ $playback['status'] ?? 'idle' }} · {{ __('Hangerő') }}: {{ $playback['volume'] ?? '—' }}</p>
  </section>

  <section class="rounded-2xl border border-white/5 bg-base-200/40 p-5 space-y-3">
    <h2 class="font-medium flex items-center gap-2"><i class="fa-solid fa-wave-square"></i> {{ __('Teszthang') }}</h2>
    <p class="text-sm opacity-70">{{ __('A webes teszthang csak a player hangerőjét állítja átmenetileg alacsonyra (max 25%). Fizikai ALSA speaker-test a NAS-on manuális.') }}</p>
    <form method="post" action="{{ route('admin.audio.test') }}">@csrf
      <input type="hidden" name="volume" value="15">
      <button class="btn btn-warning btn-sm gap-2"><i class="fa-solid fa-volume-low"></i> {{ __('Biztonságos hangerőpróba') }}</button>
    </form>
  </section>

  <section class="rounded-2xl border border-white/5 bg-base-200/40 p-5">
    <h2 class="font-medium mb-2 flex items-center gap-2"><i class="fa-brands fa-apple"></i> AirPlay</h2>
    <p class="text-sm opacity-70">
      {{ __('Konfigurálva') }}: {{ !empty($airplay['configured']) ? __('igen') : __('nem') }}
      · {{ $airplay['name'] ?? '' }}
      · {{ __('Állapot') }}: {{ $airplay['status'] }}
    </p>
    <p class="text-xs opacity-50 mt-2">{{ __('Shairport Sync a docker compose `airplay` profiljával indítható a NAS-on. Windows localhoston nincs ALSA/AirPlay validáció.') }}</p>
  </section>
</div>
@endsection
