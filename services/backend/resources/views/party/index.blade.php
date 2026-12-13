@extends('layouts.app')
@section('title', __('Party').' – Audivo')
@section('heading', __('Party mód'))
@section('content')
<div class="max-w-4xl">
  <p class="text-sm opacity-70 mb-4">
    {{ __('Házigazda felület — a vendégek regisztráció nélkül, meghívó linken vagy QR-kódon csatlakoznak.') }}
    <span class="opacity-80">{{ __('Vendég link a Party létrehozása után a QR / meghívó URL.') }}</span>
  </p>
  <div id="bn-party-host-root"></div>
</div>
@endsection
@push('scripts')
@php
  $playerPublic = rtrim((string) config('bnetwork.player_public_url'), '/');
  $partyHostVer = @filemtime(base_path('../player/public/party-host.js')) ?: time();
@endphp
<script src="{{ $playerPublic }}/socket.io/socket.io.js"></script>
<script src="{{ $playerPublic }}/party-host.js?v={{ $partyHostVer }}"></script>
<script>
(function () {
  const root = document.getElementById('bn-party-host-root');
  if (!root) return;
  if (!window.PartyHost) {
    root.innerHTML = '<div class="alert alert-warning"><i class="fa-solid fa-triangle-exclamation"></i><div><p class="font-medium">A Party UI nem töltődött be</p><p class="text-sm">Indítsd el a player szolgáltatást (port 3080), majd frissítsd az oldalt.<br><span class="opacity-70">services/player → npm run dev:local</span></p></div></div>';
    return;
  }
  PartyHost.mount(root, { apiBase: '', socketUrl: BN.playerPublicUrl });
})();
</script>
@endpush
