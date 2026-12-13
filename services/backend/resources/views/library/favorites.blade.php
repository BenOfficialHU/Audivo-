@extends('layouts.app')
@section('title', __('Kedvencek'))
@section('heading', __('Kedvencek'))
@section('content')
<div class="flex gap-2 mb-4">
  <a href="?sort=date" class="btn btn-sm {{ $sort==='date'?'btn-primary':'btn-ghost' }}">{{ __('Dátum') }}</a>
  <a href="?sort=name" class="btn btn-sm {{ $sort==='name'?'btn-primary':'btn-ghost' }}">{{ __('Név') }}</a>
  <a href="?sort=artist" class="btn btn-sm {{ $sort==='artist'?'btn-primary':'btn-ghost' }}">{{ __('Előadó') }}</a>
</div>
@include('partials.track-section', ['title' => '', 'items' => $favorites->getCollection()->map->track])
{{ $favorites->withQueryString()->links() }}
@endsection
