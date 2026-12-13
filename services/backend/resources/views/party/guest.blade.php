<!DOCTYPE html>
<html lang="hu" data-theme="audivo-dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  @include('partials.brand-head', ['theme' => 'audivo-dark'])
  <title>Party {{ $code }} – Audivo</title>
</head>
<body class="bg-base-100 text-base-content min-h-screen">
@php $playerPublic = rtrim((string) config('bnetwork.player_public_url'), '/'); @endphp
<div class="max-w-lg mx-auto p-4 space-y-4">
  <header class="text-center sm:text-left">
    <img src="{{ asset('brand/logo-dark.png') }}" alt="Audivo" class="h-8 w-auto mb-2 mx-auto sm:mx-0">
    <p class="text-xs opacity-60">Audivo · Party</p>
    <h1 id="party-name" class="text-xl font-semibold">Csatlakozás…</h1>
    <p id="party-meta" class="text-sm opacity-70"></p>
  </header>

  <div id="join-panel" class="card bg-base-200 border border-base-300">
    <div class="card-body gap-3">
      <form id="join-form" class="space-y-3">
        <label class="form-control">
          <span class="label-text">Megjelenő név</span>
          <input id="display-name" class="input input-bordered" required maxlength="64" autocomplete="nickname">
        </label>
        <label class="form-control">
          <span class="label-text">PIN (ha van)</span>
          <input id="pin" class="input input-bordered" type="password" maxlength="32" autocomplete="off">
        </label>
        <p id="join-error" class="text-error text-sm hidden"></p>
        <button class="btn btn-primary w-full">Csatlakozás</button>
      </form>
    </div>
  </div>

  <div id="guest-panel" class="space-y-4 hidden">
    <section class="card bg-base-200 border border-base-300">
      <div class="card-body gap-2">
        <h2 class="card-title text-base">Most szól</h2>
        <img id="now-art" alt="" class="w-full aspect-square max-h-48 object-cover rounded-box hidden bg-base-300">
        <p id="now-title" class="font-medium">—</p>
        <p id="now-sub" class="text-sm opacity-60"></p>
        <p id="now-status" class="text-xs opacity-50"></p>
      </div>
    </section>
    <section class="card bg-base-200 border border-base-300">
      <div class="card-body gap-2">
        <h2 class="card-title text-base">Keresés / kérés</h2>
        <div id="search-root"></div>
      </div>
    </section>
    <section class="card bg-base-200 border border-base-300">
      <div class="card-body gap-2">
        <h2 class="card-title text-base">Várólista</h2>
        <ul id="queue-list" class="space-y-2 text-sm"></ul>
      </div>
    </section>
    <section class="card bg-base-200 border border-base-300">
      <div class="card-body gap-2">
        <h2 class="card-title text-base">Függő kérések</h2>
        <ul id="pending-list" class="space-y-2 text-sm"></ul>
      </div>
    </section>
  </div>
</div>

<script>
  window.BN_GUEST = {
    code: @json($code),
    playerUrl: @json($playerPublic),
    appUrl: @json(rtrim((string) config('app.url'), '/')),
  };
</script>
<script src="{{ $playerPublic }}/socket.io/socket.io.js"></script>
<script src="{{ asset('js/bn-toast.js') }}"></script>
<script src="{{ asset('js/music-search.js') }}"></script>
<script src="{{ $playerPublic }}/party-guest.js?v={{ @filemtime(base_path('../player/public/party-guest.js')) ?: time() }}"></script>
</body>
</html>
