@extends('layouts.app')
@section('title', __('Felhasználók'))
@section('heading', __('Felhasználók'))
@section('content')
<form method="post" action="{{ route('admin.users.store') }}" class="grid md:grid-cols-5 gap-2 mb-6 p-4 rounded-xl bg-base-200/40 border border-white/5">
  @csrf
  <input name="name" class="input input-bordered input-sm" placeholder="{{ __('Név') }}" required>
  <input name="email" type="email" class="input input-bordered input-sm" placeholder="Email" required>
  <input name="password" type="password" class="input input-bordered input-sm" placeholder="{{ __('Jelszó (min. 8)') }}" required>
  <select name="role" class="select select-bordered select-sm">
    <option value="member">Member</option>
    <option value="administrator">Administrator</option>
  </select>
  <button class="btn btn-primary btn-sm">{{ __('Létrehozás') }}</button>
</form>
<div class="overflow-x-auto">
<table class="table table-sm">
  <thead><tr><th>{{ __('Név') }}</th><th>Email</th><th>{{ __('Szerep') }}</th><th>{{ __('Állapot') }}</th><th>{{ __('Utolsó belépés') }}</th><th></th></tr></thead>
  <tbody>
  @foreach($users as $u)
    <tr>
      <td>{{ $u->display_name ?: $u->name }}</td>
      <td>{{ $u->email }}</td>
      <td>{{ $u->role }}</td>
      <td>{{ $u->is_active ? __('aktív') : __('inaktív') }}</td>
      <td>{{ $u->last_login_at?->timezone(config('bnetwork.timezone'))->format('Y.m.d H:i') ?: '—' }}</td>
      <td>
        @if($u->is_active)
          <form method="post" action="{{ route('admin.users.deactivate', $u) }}">@csrf<button class="btn btn-ghost btn-xs">{{ __('Deaktivál') }}</button></form>
        @else
          <form method="post" action="{{ route('admin.users.activate', $u) }}">@csrf<button class="btn btn-ghost btn-xs">{{ __('Aktivál') }}</button></form>
        @endif
      </td>
    </tr>
  @endforeach
  </tbody>
</table>
</div>
{{ $users->links() }}
@endsection
