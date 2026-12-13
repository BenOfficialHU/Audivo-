<!DOCTYPE html>
@php $appName = config('bnetwork.name', 'Audivo'); @endphp
<html lang="hu" data-theme="audivo-dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    @include('partials.brand-head', ['theme' => 'audivo-dark'])
    <title>{{ __('Bejelentkezés') }} – {{ $appName }}</title>
</head>
<body class="min-h-screen bg-base-100 text-base-content flex items-center justify-center p-4">
    <div class="card w-full max-w-md bg-base-200 border border-base-300">
        <div class="card-body gap-3">
            <div class="flex flex-col items-center text-center gap-2 mb-1">
                <img src="{{ asset('brand/logo-dark.png') }}" alt="{{ $appName }}" class="h-10 w-auto">
                <p class="text-sm opacity-70">Your server. Everyone's music.</p>
            </div>
            <h1 class="card-title text-xl justify-center mb-1">{{ __('Bejelentkezés') }}</h1>
            @if ($errors->any())
                <div class="alert alert-error text-sm"><ul>@foreach($errors->all() as $e)<li>{{ $e }}</li>@endforeach</ul></div>
            @endif
            <form method="post" action="{{ route('login') }}" class="space-y-3">
                @csrf
                <label class="form-control">
                    <span class="label-text">{{ __('Email') }}</span>
                    <input type="email" name="email" value="{{ old('email') }}" required class="input input-bordered" autocomplete="username">
                </label>
                <label class="form-control">
                    <span class="label-text">{{ __('Jelszó') }}</span>
                    <input type="password" name="password" required class="input input-bordered" autocomplete="current-password">
                </label>
                <label class="label cursor-pointer justify-start gap-2">
                    <input type="checkbox" name="remember" class="checkbox checkbox-primary checkbox-sm">
                    <span class="label-text">{{ __('Emlékezz rám') }}</span>
                </label>
                <button class="btn btn-primary w-full gap-2"><i class="fa-solid fa-right-to-bracket"></i> {{ __('Belépés') }}</button>
            </form>
            <p class="audivo-credit text-center mt-2">Developed by bendev</p>
            <p class="text-xs opacity-50 text-center">{{ __('A nyilvános regisztráció ki van kapcsolva. Első admin: Setup Wizard vagy php artisan bn:create-admin') }}</p>
        </div>
    </div>
</body>
</html>
