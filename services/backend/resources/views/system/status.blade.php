@extends('layouts.app')
@section('title', __('Rendszerállapot'))
@section('heading', __('Rendszerállapot'))
@section('content')
<div class="grid md:grid-cols-2 gap-4">
  <div class="rounded-xl border border-white/5 bg-base-200/50 p-4">
    <h2 class="font-medium mb-2 flex items-center gap-2"><i class="fa-solid fa-server"></i> Laravel</h2>
    <p>{{ $laravel['status'] }} · v{{ $laravel['version'] }}</p>
    <p class="text-xs opacity-60">App: {{ $appVersion }}</p>
  </div>
  <div class="rounded-xl border border-white/5 bg-base-200/50 p-4">
    <h2 class="font-medium mb-2 flex items-center gap-2"><i class="fa-solid fa-database"></i> MariaDB / DB</h2>
    <p>{{ $database['status'] }}</p>
  </div>
  <div class="rounded-xl border border-white/5 bg-base-200/50 p-4">
    <h2 class="font-medium mb-2 flex items-center gap-2"><i class="fa-solid fa-compact-disc"></i> Player Service</h2>
    <pre class="text-xs opacity-80 whitespace-pre-wrap">{{ json_encode($player, JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE) }}</pre>
  </div>
  <div class="rounded-xl border border-white/5 bg-base-200/50 p-4">
    <h2 class="font-medium mb-2 flex items-center gap-2"><i class="fa-brands fa-youtube"></i> YouTube kereső</h2>
    <pre class="text-xs opacity-80 whitespace-pre-wrap">{{ json_encode($search, JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE) }}</pre>
  </div>
  <div class="rounded-xl border border-white/5 bg-base-200/50 p-4">
    <h2 class="font-medium mb-2 flex items-center gap-2"><i class="fa-solid fa-volume-high"></i> {{ __('Hangkimenet') }}</h2>
    <p>{{ $audio['active']['name'] ?? '—' }}</p>
    <p class="text-xs opacity-60 font-mono">{{ $audio['active']['device'] ?? '' }}</p>
  </div>
  <div class="rounded-xl border border-white/5 bg-base-200/50 p-4">
    <h2 class="font-medium mb-2 flex items-center gap-2"><i class="fa-brands fa-apple"></i> AirPlay</h2>
    <p>{{ $airplay['status'] }} · {{ $airplay['name'] ?? '' }}</p>
    <p class="text-xs opacity-50">{{ __('NAS healthcheck nélkül az állapot nem igazolt.') }}</p>
  </div>
  <div class="rounded-xl border border-white/5 bg-base-200/50 p-4 md:col-span-2">
    <h2 class="font-medium mb-2">{{ __('Lejátszás') }}</h2>
    <p>{{ $playback['status'] ?? '—' }} · {{ $playback['current']['title'] ?? __('nincs aktuális szám') }}</p>
  </div>
  <div class="rounded-xl border border-white/5 bg-base-200/50 p-4 md:col-span-2">
    <h2 class="font-medium mb-2 flex items-center gap-2"><i class="fa-solid fa-gauge-high"></i> {{ __('Teljesítményminták') }}</h2>
    @if(!empty($metrics))
      <div class="grid sm:grid-cols-3 gap-3 text-sm">
        <div>
          <p class="opacity-60 text-xs">{{ __('Keresés avg') }}</p>
          <p class="font-mono">{{ $metrics['search']['avgMs'] ?? '—' }} ms</p>
          <p class="text-xs opacity-50">{{ __('cél') }} &lt; {{ $metrics['targets']['liveSearchMs'] ?? 2000 }} ms</p>
        </div>
        <div>
          <p class="opacity-60 text-xs">{{ __('Track start avg') }}</p>
          <p class="font-mono">{{ $metrics['trackStart']['avgMs'] ?? '—' }} ms</p>
          <p class="text-xs opacity-50">{{ __('cél') }} &lt; {{ $metrics['targets']['trackStartMs'] ?? 3000 }} ms</p>
        </div>
        <div>
          <p class="opacity-60 text-xs">Uptime</p>
          <p class="font-mono">{{ $metrics['uptimeSec'] ?? '—' }} s</p>
        </div>
      </div>
      <p class="text-xs opacity-50 mt-2">{{ $metrics['note'] ?? '' }}</p>
    @else
      <p class="text-sm opacity-60">{{ __('A player metrics endpoint nem érhető el.') }}</p>
    @endif
  </div>
</div>
@endsection
