@extends('layouts.app')
@section('title', __('Lejátszási listák'))
@section('heading', __('Lejátszási listák'))
@section('content')
<form method="post" action="{{ route('library.playlists.store') }}" class="flex flex-col sm:flex-row gap-2 mb-6 max-w-xl">
  @csrf
  <input name="name" class="input input-bordered flex-1" placeholder="{{ __('Új lista neve') }}" required>
  <button class="btn btn-primary gap-2"><i class="fa-solid fa-plus"></i> {{ __('Létrehozás') }}</button>
</form>
<div class="bn-card-grid">
@foreach($playlists as $pl)
  <a href="{{ route('library.playlists.show', $pl) }}" class="bn-track-card block">
    <div class="aspect-square rounded-lg bg-base-300 flex items-center justify-center text-3xl opacity-40"><i class="fa-solid fa-list"></i></div>
    <p class="title truncate">{{ $pl->name }}</p>
    <p class="sub">{{ $pl->items_count }} {{ __('tétel') }}</p>
  </a>
@endforeach
</div>
@endsection
