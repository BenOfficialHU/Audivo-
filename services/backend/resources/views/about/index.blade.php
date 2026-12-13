@extends('layouts.app')
@section('title', __('Névjegy').' – Audivo')
@section('heading', __('Névjegy'))
@section('content')
@php
  $theme = auth()->user()->theme ?? 'audivo-dark';
  $logo = $theme === 'audivo-light' ? 'brand/logo-light.png' : 'brand/logo-dark.png';
@endphp
<div class="max-w-xl mx-auto">
  <section class="card bg-base-200 border border-base-300">
    <div class="card-body items-center text-center gap-3">
      <img src="{{ asset($logo) }}" alt="Audivo" class="h-12 w-auto">
      <p class="text-base opacity-80">Your server. Everyone's music.</p>
      <p class="audivo-credit">Developed by bendev</p>
      <div class="divider my-1"></div>
      <p class="text-sm opacity-70">
        {{ __('Self-hosted közösségi zeneszerver központi lejátszással és Party móddal.') }}
      </p>
      <p class="text-xs opacity-50">Audivo v0.1.0</p>
    </div>
  </section>
</div>
@endsection
