@extends('layouts.app')
@section('title', __('Keresés').' – Audivo')
@section('heading', __('Keresés'))
@section('content')
<div id="bn-party-search-banner" class="alert alert-info shadow-sm mb-4 hidden">
  <i class="fa-solid fa-users"></i>
  <div>
    <h3 class="font-bold">{{ __('Party aktív') }}</h3>
    <div class="text-sm">{{ __('A Most szól a házigazdáé — te a várólista végére tehetsz.') }}</div>
  </div>
</div>
<div id="bn-search-root" class="bn-search-page" data-query="{{ request('q') }}"></div>
@endsection
@push('scripts')
<script src="{{ asset('js/music-search.js') }}"></script>
<script>
(function () {
  const root = document.getElementById('bn-search-root');
  if (!root || !window.MusicSearch) return;

  async function queueAdd(payload) {
    const res = await fetch('/player-api/queue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': BN.csrf, Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (data.error === 'spotify_connect_pending') {
        if (window.BnToast) BnToast.info(data.message || 'Spotify lejátszás Connect után.');
        return { queued: false, message: data.message || data.error };
      }
      throw new Error(data.message || data.error || 'Hiba a várólistánál');
    }
    if (data.forcedPlacement === 'end' && window.BnToast) {
      BnToast.info(data.message || 'Party aktív: a lista végére került.');
    }
    if (data.state && window.BNPlayer) BNPlayer.render(data.state);
    return data;
  }

  fetch('/player-api/search/status', { headers: { Accept: 'application/json' } })
    .then((r) => r.json())
    .catch(() => ({}))
    .then((status) => {
      const partyActive = Boolean(status.partyActive);
      const perms = status.permissions || {};
      const banner = document.getElementById('bn-party-search-banner');
      if (partyActive && banner) banner.classList.remove('hidden');

      MusicSearch.mount(root, {
        searchPath: '/player-api/search',
        statusPath: '/player-api/search/status',
        initialQuery: root.dataset.query || '',
        permissions: {
          canPlayNow: partyActive ? false : perms.canPlayNow !== false,
          canAddToQueue: perms.canAddToQueue !== false,
          canPlayNext: partyActive ? false : perms.canPlayNext !== false,
        },
        onQueueAdd: queueAdd,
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
    });
})();
</script>
@endpush
