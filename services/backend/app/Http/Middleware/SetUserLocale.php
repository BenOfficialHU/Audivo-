<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

class SetUserLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $locale = $request->user()?->locale ?: config('app.locale', 'hu');
        if (! in_array($locale, ['hu', 'en'], true)) {
            $locale = 'hu';
        }
        App::setLocale($locale);

        return $next($request);
    }
}
