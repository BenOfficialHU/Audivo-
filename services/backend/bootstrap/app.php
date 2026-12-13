<?php

use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\EnsureSetupState;
use App\Http\Middleware\SetUserLocale;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        // NPM / Docker LAN only by default — override via TRUSTED_PROXIES (comma CIDRs, or * / none)
        $trusted = (string) env('TRUSTED_PROXIES', '10.0.0.0/8,172.16.0.0/12,192.168.0.0/16');
        if ($trusted === '*') {
            $middleware->trustProxies(at: '*');
        } elseif ($trusted !== '' && strtolower($trusted) !== 'none') {
            $middleware->trustProxies(at: array_values(array_filter(array_map(
                static fn (string $v): string => trim($v),
                explode(',', $trusted)
            ))));
        }

        $middleware->web(append: [
            SetUserLocale::class,
        ]);
        // Global so it always runs before route `auth` (priority reordering)
        $middleware->prepend(EnsureSetupState::class);
        $middleware->prependToPriorityList(
            before: \Illuminate\Auth\Middleware\Authenticate::class,
            prepend: EnsureSetupState::class,
        );
        $middleware->validateCsrfTokens(except: [
            'internal/*',
            'api/party/join',
            'api/party/pending/*/vote',
            'api/queue',
        ]);
        $middleware->alias([
            'role' => EnsureRole::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
