@extends('layouts.app')
@section('title', 'HITSTER')
@section('heading', 'HITSTER mód')
@section('content')
<div class="max-w-2xl space-y-6">
  <section class="rounded-2xl border border-white/5 bg-base-200/40 p-5 space-y-3">
    <p class="text-sm opacity-80">{{ __('HITSTER játék közben a központi YouTube várólista szünetel, az Auto-DJ leáll, és a hangkimenet külső forrásnak (AirPlay) adható át. Kilépéskor a várólista megmarad.') }}</p>
    <form method="post" action="{{ route('hitster.update') }}" class="space-y-3">@csrf
      <label class="label cursor-pointer justify-start gap-3">
        <input type="checkbox" name="enabled" value="1" class="toggle toggle-warning" @checked($enabled)>
        <span class="label-text">{{ __('HITSTER mód aktív') }}</span>
      </label>
      <label class="label cursor-pointer justify-start gap-3">
        <input type="checkbox" name="hide_metadata" value="1" class="toggle" @checked($hideMeta)>
        <span class="label-text">{{ __('Zeneszám metaadat elrejtése (cím / előadó / borító)') }}</span>
      </label>
      <button class="btn btn-primary btn-sm">{{ __('Mentés') }}</button>
    </form>
  </section>

  <section class="rounded-2xl border border-white/5 bg-base-200/40 p-5">
    <h2 class="font-medium mb-2">{{ __('Aktuális hangforrás') }}</h2>
    <p class="text-sm">
      @if($enabled)
        <span class="badge badge-warning">HITSTER</span>
        <span class="opacity-70 ml-2">{{ __('Külső forrás várható (AirPlay). Nem találgatunk metaadatot.') }}</span>
      @else
        <span class="badge badge-ghost">YouTube</span>
        <span class="opacity-70 ml-2">{{ $playback['status'] ?? 'idle' }}</span>
      @endif
    </p>
    @if($enabled && $hideMeta)
      <div class="mt-4 aspect-video rounded-xl bg-base-300 flex items-center justify-center opacity-60">
        <i class="fa-solid fa-eye-slash text-3xl"></i>
      </div>
    @endif
    <p class="text-xs opacity-50 mt-3">{{ __('Nincs nem dokumentált HITSTER API. A kompatibilitást eredeti HITSTER app + telefonos AirPlay lejátszással kell manuálisan igazolni a NAS-on.') }}</p>
  </section>
</div>
@endsection
