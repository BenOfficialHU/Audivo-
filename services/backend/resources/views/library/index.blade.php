@extends('layouts.app')
@section('title', __('Zenetár').' – Audivo')
@section('heading', __('Saját zenetár'))
@section('content')
<div class="grid md:grid-cols-3 gap-4">
  <a href="{{ route('library.favorites') }}" class="rounded-2xl bg-base-200/60 border border-white/5 p-5 hover:brightness-110">
    <i class="fa-solid fa-heart text-2xl text-error mb-3"></i>
    <h2 class="font-semibold">{{ __('Kedvencek') }}</h2>
    <p class="text-sm opacity-60">{{ $favoritesCount }} {{ __('szám') }}</p>
  </a>
  <a href="{{ route('library.playlists') }}" class="rounded-2xl bg-base-200/60 border border-white/5 p-5 hover:brightness-110">
    <i class="fa-solid fa-list text-2xl text-sky-400 mb-3"></i>
    <h2 class="font-semibold">{{ __('Lejátszási listák') }}</h2>
    <p class="text-sm opacity-60">{{ $playlists->count() }} {{ __('lista') }}</p>
  </a>
  <a href="{{ route('library.history') }}" class="rounded-2xl bg-base-200/60 border border-white/5 p-5 hover:brightness-110">
    <i class="fa-solid fa-clock-rotate-left text-2xl mb-3"></i>
    <h2 class="font-semibold">{{ __('Előzmények') }}</h2>
    <p class="text-sm opacity-60">{{ __('Saját lejátszások') }}</p>
  </a>
</div>
@endsection
