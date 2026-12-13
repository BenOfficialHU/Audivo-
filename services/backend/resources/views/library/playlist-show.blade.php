@extends('layouts.app')
@section('title', $playlist->name)
@section('heading', $playlist->name)
@section('content')
<p class="opacity-70 text-sm mb-4">{{ $playlist->description }}</p>
<form method="post" action="{{ route('library.playlists.destroy', $playlist) }}" onsubmit="return confirm('{{ __('Biztosan törlöd?') }}')">
  @csrf @method('DELETE')
  <button class="btn btn-error btn-sm gap-2 mb-4"><i class="fa-solid fa-trash"></i> {{ __('Törlés') }}</button>
</form>
@include('partials.track-section', ['title' => __('Számok'), 'items' => $playlist->items->map->track])
@endsection
