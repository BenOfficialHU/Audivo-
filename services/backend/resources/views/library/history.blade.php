@extends('layouts.app')
@section('title', __('Előzmények'))
@section('heading', __('Lejátszási előzmények'))
@section('content')
<form method="post" action="{{ route('library.history.clear') }}" class="mb-4" onsubmit="return confirm('{{ __('Törlöd a saját előzményeket?') }}')">
  @csrf @method('DELETE')
  <button class="btn btn-ghost btn-sm">{{ __('Saját előzmények törlése') }}</button>
</form>
<ul class="space-y-2">
@foreach($history as $h)
  <li class="flex gap-3 items-center rounded-xl bg-base-200/50 p-2">
    <img src="{{ $h->track?->thumbnail_url }}" class="w-12 h-12 rounded-lg object-cover bg-base-300" alt="">
    <div class="min-w-0 flex-1">
      <p class="truncate font-medium">{{ $h->track?->title }}</p>
      <p class="text-xs opacity-60">{{ $h->played_at?->timezone(config('bnetwork.timezone'))->format('Y.m.d H:i') }} · {{ $h->source }} · {{ $h->status }}</p>
    </div>
  </li>
@endforeach
</ul>
{{ $history->links() }}
@endsection
