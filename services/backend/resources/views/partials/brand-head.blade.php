@php
  $appName = config('bnetwork.name', 'Audivo');
  $theme = $theme ?? (auth()->user()->theme ?? 'audivo-dark');
  if (! in_array($theme, ['audivo-dark', 'audivo-light'], true)) {
      $theme = 'audivo-dark';
  }
  $themeColor = $theme === 'audivo-light' ? '#EEF2EC' : '#101714';
  $themeCss = @filemtime(public_path('css/audivo-theme.css')) ?: time();
@endphp
<meta name="theme-color" content="{{ $themeColor }}">
<meta name="color-scheme" content="{{ $theme === 'audivo-light' ? 'light' : 'dark' }}">
<meta name="application-name" content="{{ $appName }}">
<meta name="author" content="bendev">
<link rel="icon" href="{{ asset('favicon.ico') }}" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="{{ asset('brand/favicon-32.png') }}">
<link rel="apple-touch-icon" href="{{ asset('brand/apple-touch-icon.png') }}">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<script src="{{ asset('js/fa-loader.js') }}"></script>
<script src="https://cdn.tailwindcss.com"></script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@4.12.24/dist/full.min.css">
<link rel="stylesheet" href="{{ asset('css/audivo-theme.css') }}?v={{ $themeCss }}">
<script>
  document.documentElement.setAttribute('data-theme', @json($theme));
  try {
    var stored = localStorage.getItem('audivo-theme');
    if (stored === 'audivo-dark' || stored === 'audivo-light') {
      document.documentElement.setAttribute('data-theme', stored);
    }
  } catch (e) {}
</script>
