<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Platform area: only the active super administrator without an organization. Never sets a tenant context. */
class PlatformAdmin
{
    public function handle(Request $request, Closure $next)
    {
        abort_unless($request->user()?->isPlatformAdmin(), 403, 'Нет доступа.');
        $response = $next($request);
        $response->headers->set('Cache-Control', 'private, no-store, max-age=0');
        $response->headers->set('X-Robots-Tag', 'noindex');

        return $response;
    }
}
