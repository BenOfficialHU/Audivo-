@extends('layouts.app')
@section('title', __('Most szól').' – Audivo')
@section('heading', __('Most szól'))
@section('content')
<div class="max-w-xl mx-auto text-center py-6" id="np-root">
  <img id="np-art" class="w-64 h-64 mx-auto rounded-2xl object-cover bg-base-300 shadow-xl" alt="">
  <h2 id="np-title" class="text-2xl font-semibold mt-6">{{ __('Nincs aktív lejátszás') }}</h2>
  <p id="np-sub" class="opacity-60 mt-1"></p>
  <p class="text-xs mt-2 opacity-50 bn-provider-badge" id="np-provider" hidden><i class="fa-brands fa-youtube"></i> YouTube</p>
  <div class="flex items-center gap-2 mt-6">
    <span id="np-time" class="text-xs tabular-nums">0:00</span>
    <input id="np-seek" type="range" min="0" max="0" value="0" class="range range-primary range-sm flex-1">
    <span id="np-dur" class="text-xs tabular-nums">0:00</span>
  </div>
  <div class="flex justify-center gap-3 mt-6">
    <button type="button" class="btn btn-ghost btn-circle" data-act="shuffle" aria-label="{{ __('Véletlen') }}"><i class="fa-solid fa-shuffle"></i></button>
    <button type="button" class="btn btn-ghost btn-circle btn-lg" data-act="prev" aria-label="{{ __('Előző') }}"><i class="fa-solid fa-backward-step"></i></button>
    <button type="button" class="btn btn-primary btn-circle btn-lg" data-act="playpause" aria-label="{{ __('Lejátszás') }}"><i class="fa-solid fa-play" id="np-play"></i></button>
    <button type="button" class="btn btn-ghost btn-circle btn-lg" data-act="next" aria-label="{{ __('Következő') }}"><i class="fa-solid fa-forward-step"></i></button>
    <button type="button" class="btn btn-ghost btn-circle" data-act="repeat" aria-label="{{ __('Ismétlés') }}"><i class="fa-solid fa-repeat"></i></button>
  </div>
</div>
@endsection
@push('scripts')
<script>
(function () {
  const root = document.getElementById('np-root');
  root?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn || !window.BNPlayer) return;
    document.getElementById('bn-player-bar')?.querySelector(`[data-act="${btn.dataset.act}"]`)?.click();
  });
  setInterval(() => {
    const s = window.BNPlayer?.getState?.();
    if (!s) return;
    const c = s.current;
    document.getElementById('np-title').textContent = c?.title || 'Nincs aktív lejátszás';
    document.getElementById('np-sub').textContent = c?.artist || c?.channelTitle || (window.BNPlayer.statusLabel?.(s.status) || '');
    const art = document.getElementById('np-art');
    const prov = document.getElementById('np-provider');
    if (c?.thumbnailUrl) { art.src = c.thumbnailUrl; art.hidden = false; }
    if (prov) prov.hidden = !c;
    document.getElementById('np-play').className = (s.status === 'playing' || s.status === 'buffering') ? 'fa-solid fa-pause' : 'fa-solid fa-play';
  }, 400);
})();
</script>
@endpush
