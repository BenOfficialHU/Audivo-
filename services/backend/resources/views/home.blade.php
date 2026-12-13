@extends('layouts.app')

@section('title', __('Kezdőlap') . ' – Audivo')
@section('heading', $greeting . ', ' . ($user->display_name ?: $user->name))

@section('content')
<div class="space-y-6 w-full">
    @if($partyActive)
        <div class="alert alert-info shadow-sm">
            <i class="fa-solid fa-users"></i>
            <div>
                <h3 class="font-bold">{{ __('Party aktív') }}</h3>
                <div class="text-sm">{{ __('A házigazda vezérli a lejátszást. Te a várólista végére tehetsz zenét — a „Most szól” nem vehető el.') }}</div>
            </div>
            <a href="{{ route('party') }}" class="btn btn-sm btn-ghost">{{ __('Party') }}</a>
        </div>
    @endif

    {{-- Now-playing stays in the shell right panel + bottom bar (no duplicate card here). --}}
    <section class="card bg-base-200 shadow-sm w-full min-w-0">
        <div class="card-body gap-2">
            <div class="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <h2 class="card-title text-base gap-2">
                        <i class="fa-solid fa-magnifying-glass text-primary"></i>
                        {{ __('Indíts zenét') }}
                    </h2>
                    <p class="text-sm opacity-70">{{ __('Keresés vagy ajánlás — a hang a központi hangszórón szól.') }}</p>
                </div>
                <div class="flex flex-wrap gap-2">
                    @if($partyActive)
                        <span class="badge badge-primary gap-1 self-center"><i class="fa-solid fa-users"></i> Party</span>
                    @endif
                    @if(!empty($playback['autoDj']['enabled']))
                        <span class="badge badge-ghost gap-1 self-center"><i class="fa-solid fa-robot"></i> Auto-DJ</span>
                    @endif
                    <a href="{{ route('party') }}" class="btn btn-secondary btn-sm gap-2"><i class="fa-solid fa-users"></i> {{ __('Party') }}</a>
                    <a href="{{ route('library.playlists') }}" class="btn btn-ghost btn-sm gap-2"><i class="fa-solid fa-plus"></i> {{ __('Lista') }}</a>
                </div>
            </div>
            <div id="bn-search-root" class="bn-search-page" data-query=""></div>
        </div>
    </section>

    @include('partials.track-section', [
        'title' => __('Ajánlás · Gyakran hallgatott'),
        'items' => $frequent->map(fn ($h) => $h->track)->filter(),
        'partyActive' => $partyActive,
    ])
    @include('partials.track-section', [
        'title' => __('Ajánlás · Kedvencek'),
        'items' => $favorites->map(fn ($f) => $f->track)->filter(),
        'partyActive' => $partyActive,
    ])
    @include('partials.track-section', [
        'title' => __('Ajánlás · Legutóbb'),
        'items' => $recent->map(fn ($h) => $h->track)->filter(),
        'partyActive' => $partyActive,
    ])

    <section>
        <h2 class="text-lg font-medium mb-3">{{ __('Lejátszási listáim') }}</h2>
        <div class="bn-card-grid">
            @forelse($playlists as $pl)
                <a href="{{ route('library.playlists.show', $pl) }}" class="bn-track-card block hover:brightness-110">
                    <div class="aspect-square rounded-lg bg-base-300 flex items-center justify-center text-3xl opacity-40">
                        <i class="fa-solid fa-list"></i>
                    </div>
                    <p class="title truncate">{{ $pl->name }}</p>
                    <p class="sub truncate">{{ $pl->description }}</p>
                </a>
            @empty
                <p class="text-sm opacity-60 col-span-full">{{ __('Még nincs saját lista.') }} <a class="link link-primary" href="{{ route('library.playlists') }}">{{ __('Létrehozás') }}</a></p>
            @endforelse
        </div>
    </section>
</div>
@endsection

@push('scripts')
<script src="{{ asset('js/music-search.js') }}"></script>
<script src="{{ asset('js/home-queue.js') }}"></script>
<script>
(function () {
  const partyActive = @json((bool) $partyActive);
  const canPlayNow = !partyActive;

  const root = document.getElementById('bn-search-root');
  if (root && window.MusicSearch) {
    MusicSearch.mount(root, {
      searchPath: '/player-api/search',
      statusPath: '/player-api/search/status',
      permissions: {
        canPlayNow: canPlayNow,
        canAddToQueue: true,
        canPlayNext: canPlayNow,
      },
      onQueueAdd: async (payload) => {
        if (partyActive && (payload.placement === 'now' || payload.placement === 'next')) {
          payload = { ...payload, placement: 'end' };
          if (window.BnToast) BnToast.info('Party aktív: a szám a várólista végére került.');
        }
        const res = await fetch('/player-api/queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': BN.csrf, Accept: 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = data.message || data.error || 'Hiba a várólistánál';
          if (data.error === 'spotify_connect_pending' && window.BnToast) {
            BnToast.info(data.message || 'Spotify lejátszás Connect után.');
            return { queued: false, message: msg };
          }
          if (data.error === 'party_active_queue_end_only' && window.BnToast) {
            BnToast.warning(data.message || 'Party alatt csak a lista végére tehetsz.');
          }
          throw new Error(msg);
        }
        if (data.state && window.BNPlayer) BNPlayer.render(data.state);
        return data;
      },
      onPlaylistAdd: async (playlistId, placement) => {
        let place = placement || 'end';
        if (partyActive && (place === 'now' || place === 'next')) place = 'end';
        const res = await fetch('/player-api/queue/playlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': BN.csrf, Accept: 'application/json' },
          body: JSON.stringify({ playlistId, placement: place }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || data.error || 'Lista hozzáadása sikertelen');
        if (data.state && window.BNPlayer) BNPlayer.render(data.state);
        return data;
      },
    });
  }

  if (window.HomeQueue) {
    HomeQueue.bind({ partyActive: partyActive });
  }
})();
</script>
@endpush
