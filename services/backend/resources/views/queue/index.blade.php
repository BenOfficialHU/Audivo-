@extends('layouts.app')
@section('title', __('Várólista').' – Audivo')
@section('heading', __('Várólista'))
@section('content')
<div class="flex items-center justify-between gap-2 mb-4">
  <p id="queue-total" class="text-sm opacity-70"></p>
  <button type="button" id="btn-queue-clear" class="btn btn-ghost btn-sm gap-2">
    <i class="fa-solid fa-trash"></i> {{ __('Ürítés') }}
  </button>
</div>
<div id="bn-queue-root" class="bn-queue-page"></div>
@endsection
@push('scripts')
<script src="{{ asset('js/queue-view.js') }}"></script>
<script>
(function () {
  const root = document.getElementById('bn-queue-root');
  if (!root || !window.QueueView) return;

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': BN.csrf,
        Accept: 'application/json',
        ...(opts.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || data.error || 'Hiba');
    return data;
  }

  const view = QueueView.mount(root, {
    onRemove: async (id) => {
      const data = await api('/player-api/queue/' + encodeURIComponent(id), { method: 'DELETE' });
      if (data.state) {
        view.render(data.state);
        if (window.BNPlayer) BNPlayer.render(data.state);
      }
    },
    onReorder: async (orderedIds, expectedVersion) => {
      const data = await api('/player-api/queue/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds, expectedVersion }),
      });
      if (data.state) {
        view.render(data.state);
        if (window.BNPlayer) BNPlayer.render(data.state);
      }
    },
  });

  document.getElementById('btn-queue-clear')?.addEventListener('click', async () => {
    if (!confirm(@json(__('Biztosan üríted a várólistát?')))) return;
    const data = await api('/player-api/queue/clear', { method: 'POST', body: '{}' });
    if (data.state) {
      view.render(data.state);
      if (window.BNPlayer) BNPlayer.render(data.state);
    }
  });

  function sync(state) {
    if (state) view.render(state);
  }
  if (window.BNPlayer?.getState()) sync(BNPlayer.getState());
  fetch('/player-api/state').then((r) => r.json()).then(sync).catch(() => {});
  // Re-bind: player-bridge already listens to socket; hook render
  const prev = window.BNPlayer?.render;
  if (window.BNPlayer && prev) {
    BNPlayer.render = function (s) {
      prev(s);
      sync(s);
    };
  }
})();
</script>
@endpush
