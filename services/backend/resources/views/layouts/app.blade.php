<!DOCTYPE html>
@php
  $playerPublic = config('bnetwork.player_public_url');
  $appName = config('bnetwork.name', 'Audivo');
  $theme = auth()->user()->theme ?? 'audivo-dark';
  $cssVer = @filemtime(public_path('css/app.css')) ?: time();
  $jsVer = @filemtime(public_path('js/app-shell.js')) ?: time();
  $toastVer = @filemtime(public_path('js/bn-toast.js')) ?: $jsVer;
  $logo = in_array($theme, ['audivo-light'], true) ? 'brand/logo-light.png' : 'brand/logo-dark.png';
@endphp
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" data-theme="{{ $theme }}" id="bn-html">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    @include('partials.brand-head', ['theme' => $theme])
    <title>@yield('title', $appName)</title>
    <link rel="stylesheet" href="{{ asset('css/app.css') }}?v={{ $cssVer }}">
    @stack('head')
</head>
<body class="bn-body bg-base-100 text-base-content">
<div class="bn-shell" id="bn-shell">
    <aside class="bn-sidebar bg-base-200" id="bn-sidebar">
        <div class="bn-sidebar-scroll">
            <div class="bn-brand">
                <button type="button" class="btn btn-ghost btn-sm btn-circle" id="btn-sidebar-toggle" aria-label="{{ __('Oldalsáv') }}" title="{{ __('Oldalsáv') }}">
                    <i class="fa-solid fa-bars"></i>
                </button>
                <a href="{{ route('home') }}" class="bn-logo inline-flex items-center gap-2" title="{{ $appName }}">
                    <img src="{{ asset($logo) }}" alt="{{ $appName }}" class="bn-logo-img">
                </a>
            </div>
            <nav class="bn-nav">
                @include('partials.nav-links')
            </nav>
            <div class="bn-sidebar-playlists">
                <div class="flex items-center justify-between px-1">
                    <p class="bn-nav-label !m-0">{{ __('Listáim') }}</p>
                    <a href="{{ route('library.playlists') }}" class="btn btn-ghost btn-xs btn-circle" title="{{ __('Új lista') }}" aria-label="{{ __('Új lista') }}">
                        <i class="fa-solid fa-plus"></i>
                    </a>
                </div>
                <div id="sidebar-playlists" class="mt-1 space-y-0.5 text-sm opacity-80 px-1"></div>
            </div>
        </div>
        <div class="bn-sidebar-user">
            <a href="{{ route('settings') }}" class="bn-nav-link">
                <i class="fa-solid fa-user"></i>
                <span>{{ auth()->user()->display_name ?: auth()->user()->name }}</span>
            </a>
            <a href="{{ route('about') }}" class="bn-nav-link">
                <i class="fa-solid fa-circle-info"></i>
                <span>{{ __('Névjegy') }}</span>
            </a>
            <form method="post" action="{{ route('logout') }}" class="mt-1">@csrf
                <button type="submit" class="bn-nav-link w-full text-left">
                    <i class="fa-solid fa-right-from-bracket"></i>
                    <span>{{ __('Kijelentkezés') }}</span>
                </button>
            </form>
        </div>
    </aside>

    <div class="bn-main-col bg-base-100">
        <header class="bn-topbar bg-base-200/80 border-b border-base-300">
            <div class="flex items-center gap-2 min-w-0">
                <button type="button" class="btn btn-ghost btn-sm btn-circle lg:hidden" id="btn-sidebar-mobile" aria-label="{{ __('Menü') }}">
                    <i class="fa-solid fa-bars"></i>
                </button>
                <div class="join">
                    <button type="button" class="btn btn-ghost btn-sm btn-square join-item" id="btn-nav-back" aria-label="{{ __('Vissza') }}"><i class="fa-solid fa-chevron-left"></i></button>
                    <button type="button" class="btn btn-ghost btn-sm btn-square join-item" id="btn-nav-forward" aria-label="{{ __('Előre') }}"><i class="fa-solid fa-chevron-right"></i></button>
                </div>
                <h1 class="text-lg font-semibold truncate">@yield('heading', $appName)</h1>
            </div>
            <div class="flex items-center gap-1 shrink-0">
                <form action="{{ route('search') }}" method="get" class="hidden sm:block">
                    <label class="input input-bordered input-sm flex items-center gap-2 w-52 lg:w-64">
                        <i class="fa-solid fa-magnifying-glass opacity-50"></i>
                        <input type="search" name="q" class="grow bg-transparent border-0 outline-none" placeholder="{{ __('Keresés...') }}" value="{{ request('q') }}">
                    </label>
                </form>
                <div class="tooltip tooltip-bottom" data-tip="{{ __('Most szól panel') }}">
                    <button type="button" class="btn btn-ghost btn-sm btn-circle" id="btn-right-toggle" aria-label="{{ __('Most szól panel') }}">
                        <i class="fa-solid fa-table-columns"></i>
                    </button>
                </div>
                <div class="tooltip tooltip-bottom" data-tip="{{ __('Party') }}">
                    <a href="{{ route('party') }}" class="btn btn-ghost btn-sm btn-circle" aria-label="{{ __('Party') }}">
                        <i class="fa-solid fa-users"></i>
                    </a>
                </div>
                <div class="dropdown dropdown-end">
                    <div class="tooltip tooltip-bottom tooltip-left" data-tip="{{ __('Profil') }}">
                        <button tabindex="0" class="btn btn-ghost btn-sm btn-circle" aria-label="{{ __('Profil') }}">
                            <i class="fa-solid fa-user"></i>
                        </button>
                    </div>
                    <ul tabindex="0" class="dropdown-content menu bg-base-200 rounded-box z-30 w-52 p-2 border border-base-300">
                        <li><a href="{{ route('settings') }}"><i class="fa-solid fa-gear"></i> {{ __('Beállítások') }}</a></li>
                        <li><a href="{{ route('about') }}"><i class="fa-solid fa-circle-info"></i> {{ __('Névjegy') }}</a></li>
                        @if(auth()->user()->isAdministrator())
                            <li><a href="{{ route('admin.dashboard') }}"><i class="fa-solid fa-shield-halved"></i> {{ __('Admin') }}</a></li>
                            <li><a href="{{ route('system.status') }}"><i class="fa-solid fa-heart-pulse"></i> {{ __('Rendszerállapot') }}</a></li>
                            <li><a href="{{ route('admin.audio') }}"><i class="fa-solid fa-volume-high"></i> {{ __('Hangkimenetek') }}</a></li>
                        @endif
                        <li>
                            <form method="post" action="{{ route('logout') }}">@csrf
                                <button type="submit" class="w-full text-left"><i class="fa-solid fa-right-from-bracket"></i> {{ __('Kijelentkezés') }}</button>
                            </form>
                        </li>
                    </ul>
                </div>
            </div>
        </header>

        <main class="bn-content">
            @yield('content')
        </main>
    </div>

    <aside class="bn-right-panel bg-base-200" id="bn-right-panel" @if(!request()->routeIs('player.*')) hidden @endif>
        <div class="bn-right-panel-inner">
            <div class="flex items-center justify-between mb-3">
                <h2 class="font-semibold text-sm">{{ __('Most szól') }}</h2>
                <button type="button" class="btn btn-ghost btn-xs btn-circle xl:hidden" id="btn-right-close" aria-label="{{ __('Bezár') }}">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
            <div id="right-now-playing">
                <div class="bn-right-art is-empty bg-base-300" aria-hidden="true"><i class="fa-solid fa-compact-disc"></i></div>
                <p class="font-medium text-sm">{{ __('Nincs aktív lejátszás') }}</p>
                <p class="text-xs opacity-60 mt-0.5">{{ __('Válassz zenét a keresőből') }}</p>
            </div>
            <h3 class="font-medium mt-5 mb-2 text-sm">{{ __('Következő zenék') }}</h3>
            <ul id="right-queue" class="space-y-2 text-sm">
                <li class="opacity-50">{{ __('A várólista üres') }}</li>
            </ul>
            <a href="{{ route('queue') }}" class="btn btn-ghost btn-sm w-full mt-4 gap-2">
                <i class="fa-solid fa-list-ul"></i> {{ __('Teljes várólista') }}
            </a>
        </div>
    </aside>
</div>

<nav class="bn-mobile-nav bg-base-200 border-t border-base-300" aria-label="{{ __('Alsó navigáció') }}">
    <a href="{{ route('home') }}" class="{{ request()->routeIs('home') ? 'active' : '' }}"><i class="fa-solid fa-house"></i><span>{{ __('Kezdőlap') }}</span></a>
    <a href="{{ route('search') }}" class="{{ request()->routeIs('search') ? 'active' : '' }}"><i class="fa-solid fa-magnifying-glass"></i><span>{{ __('Keresés') }}</span></a>
    <a href="{{ route('party') }}" class="{{ request()->routeIs('party') ? 'active' : '' }}"><i class="fa-solid fa-users"></i><span>{{ __('Party') }}</span></a>
    <a href="{{ route('library') }}" class="{{ request()->routeIs('library*') ? 'active' : '' }}"><i class="fa-solid fa-music"></i><span>{{ __('Zenetár') }}</span></a>
</nav>

@include('partials.player-bar')

<script>
  window.BN = {
    playerPublicUrl: @json($playerPublic),
    csrf: @json(csrf_token()),
    userId: {{ auth()->id() }},
  };
</script>
<script src="{{ asset('js/bn-toast.js') }}?v={{ $toastVer }}"></script>
<script src="{{ $playerPublic }}/socket.io/socket.io.js"></script>
<script src="{{ asset('js/player-bridge.js') }}?v={{ $jsVer }}"></script>
<script src="{{ asset('js/app-shell.js') }}?v={{ $jsVer }}"></script>
<script>
(function () {
  if (!window.BnToast) return;
  @if(session('status'))
    BnToast.success(@json(session('status')));
  @endif
  @if(session('error'))
    BnToast.error(@json(session('error')));
  @endif
  @if($errors->any())
    @foreach($errors->all() as $err)
      BnToast.error(@json($err));
    @endforeach
  @endif
})();
</script>
@stack('scripts')
</body>
</html>
