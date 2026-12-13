<?php

namespace App\Http\Middleware;

use App\Services\SetupService;
use Closure;
use Illuminate\Http\Request;

class EnsureSetupState
{
    public function __construct(private readonly SetupService $setup) {}

    public function handle(Request $request, Closure $next)
    {
        $path = trim($request->path(), '/');
        $isSetup = str_starts_with($path, 'setup');

        if ($this->setup->isInstalled()) {
            if ($isSetup) {
                if ($request->expectsJson() || $request->ajax()) {
                    return response()->json(['error' => 'already_installed'], 409);
                }

                return redirect()->route('home');
            }

            return $next($request);
        }

        // Not installed: only setup (+ health/internal) allowed
        if ($isSetup || str_starts_with($path, 'up') || str_starts_with($path, 'internal/')) {
            return $next($request);
        }

        return redirect()->route('setup.show');
    }
}
