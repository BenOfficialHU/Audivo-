<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    /** @param  string  ...$roles */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        if (! $user || ! $user->is_active) {
            abort(403);
        }
        if ($roles && ! in_array($user->role, $roles, true) && ! $user->isAdministrator()) {
            abort(403);
        }

        return $next($request);
    }
}
