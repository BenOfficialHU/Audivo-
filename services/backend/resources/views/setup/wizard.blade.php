<!DOCTYPE html>
<html lang="hu" data-theme="audivo-dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="csrf-token" content="{{ csrf_token() }}">
  @include('partials.brand-head', ['theme' => 'audivo-dark'])
  <title>{{ __('Telepítő') }} – Audivo</title>
  <style>
    .bn-setup-bg {
      min-height: 100dvh;
      background:
        radial-gradient(1200px 600px at 10% -10%, oklch(var(--p) / 0.16), transparent 60%),
        radial-gradient(900px 500px at 100% 0%, oklch(var(--p) / 0.08), transparent 55%),
        oklch(var(--b1));
    }
  </style>
</head>
<body class="bn-setup-bg text-base-content">
<div class="max-w-2xl mx-auto px-4 py-8 sm:py-12">
  <header class="mb-8 text-center">
    <img src="{{ asset('brand/logo-dark.png') }}" alt="Audivo" class="h-10 w-auto mx-auto mb-3">
    <p class="text-sm opacity-70 mb-1">Your server. Everyone's music.</p>
    <h1 class="text-2xl font-bold tracking-tight">{{ __('Telepítővarázsló') }}</h1>
    <p class="opacity-70 mt-1 text-sm">{{ __('Egyszeri beállítás – a kulcs a Portainer stack környezeti változóiban van.') }}</p>
    <p class="audivo-credit mt-2">Developed by bendev</p>
  </header>

  <ul class="steps steps-horizontal w-full mb-6 text-xs sm:text-sm" id="bn-steps">
    <li class="step step-primary" data-step="0">Kulcs</li>
    <li class="step" data-step="1">Rendszer</li>
    <li class="step" data-step="2">Admin</li>
    <li class="step" data-step="3">Általános</li>
    <li class="step" data-step="4">Zene</li>
    <li class="step" data-step="5">Hang</li>
    <li class="step" data-step="6">Kész</li>
  </ul>

  <div class="card bg-base-200 border border-base-300">
    <div class="card-body gap-4" id="bn-setup-panel"></div>
  </div>
  <p id="bn-setup-error" class="text-error text-sm mt-4 hidden"></p>
</div>

<script>
window.BN_SETUP = {
  csrf: document.querySelector('meta[name="csrf-token"]').content,
  tokenRequired: @json($tokenRequired),
};
</script>
<script src="{{ asset('js/setup-wizard.js') }}?v={{ @filemtime(public_path('js/setup-wizard.js')) ?: time() }}"></script>
</body>
</html>
