<a href="{{ route('home') }}" class="bn-nav-link {{ request()->routeIs('home') ? 'active' : '' }}">
    <i class="fa-solid fa-house"></i><span>{{ __('Kezdőlap') }}</span>
</a>
<a href="{{ route('search') }}" class="bn-nav-link {{ request()->routeIs('search') ? 'active' : '' }}">
    <i class="fa-solid fa-magnifying-glass"></i><span>{{ __('Keresés') }}</span>
</a>
<a href="{{ route('party') }}" class="bn-nav-link {{ request()->routeIs('party') ? 'active' : '' }}">
    <i class="fa-solid fa-users"></i><span>{{ __('Party') }}</span>
</a>
<a href="{{ route('queue') }}" class="bn-nav-link {{ request()->routeIs('queue') ? 'active' : '' }}">
    <i class="fa-solid fa-list-ul"></i><span>{{ __('Várólista') }}</span>
</a>
<a href="{{ route('library') }}" class="bn-nav-link {{ request()->routeIs('library') ? 'active' : '' }}">
    <i class="fa-solid fa-music"></i><span>{{ __('Zenetár') }}</span>
</a>
<a href="{{ route('library.favorites') }}" class="bn-nav-link {{ request()->routeIs('library.favorites') ? 'active' : '' }}">
    <i class="fa-solid fa-heart"></i><span>{{ __('Kedvencek') }}</span>
</a>
<a href="{{ route('library.playlists') }}" class="bn-nav-link {{ request()->routeIs('library.playlists*') ? 'active' : '' }}">
    <i class="fa-solid fa-list"></i><span>{{ __('Lejátszási listák') }}</span>
</a>
<a href="{{ route('library.history') }}" class="bn-nav-link {{ request()->routeIs('library.history') ? 'active' : '' }}">
    <i class="fa-solid fa-clock-rotate-left"></i><span>{{ __('Előzmények') }}</span>
</a>
<a href="{{ route('hitster') }}" class="bn-nav-link {{ request()->routeIs('hitster') ? 'active' : '' }}">
    <i class="fa-solid fa-dice"></i><span>HITSTER</span>
</a>
<a href="{{ route('settings') }}" class="bn-nav-link {{ request()->routeIs('settings') ? 'active' : '' }}">
    <i class="fa-solid fa-gear"></i><span>{{ __('Beállítások') }}</span>
</a>
@if(auth()->user()->isAdministrator())
<a href="{{ route('admin.dashboard') }}" class="bn-nav-link {{ request()->routeIs('admin.*') ? 'active' : '' }}">
    <i class="fa-solid fa-shield-halved"></i><span>{{ __('Adminisztráció') }}</span>
</a>
@endif
