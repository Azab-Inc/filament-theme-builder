<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

final class ValidateLocalThemeRelay
{
    public function handle(Request $request, Closure $next): Response
    {
        try {
            return $this->validateAndForward($request, $next);
        } catch (Throwable) {
            return $this->deny($request, 'internal_error', 503);
        }
    }

    private function validateAndForward(Request $request, Closure $next): Response
    {
        $bootstrap = $request->is('local-theme/relay/bootstrap');
        if (! config('local-theme-relay.enabled') || ! app()->environment(['local', 'testing'])) {
            return $this->deny($request, 'relay_disabled', 404);
        }
        if ((string) $request->headers->get('Host') !== (string) config('local-theme-relay.host')
            || ! $request->hasSession() || strlen((string) $request->header('X-FTB-Tab-Key')) > 128) {
            return $this->deny($request, 'host_mismatch', 403);
        }
        if (! $bootstrap && ! $request->cookies->has((string) config('session.cookie'))) {
            return $this->deny($request, 'session_missing', 403);
        }
        if (! $this->sameOrigin($request)) {
            return $this->deny($request, 'origin_mismatch', 403);
        }
        if ($request->isMethod('post') && ! hash_equals($request->session()->token(), (string) $request->header('X-CSRF-TOKEN'))) {
            return $this->deny($request, 'csrf_invalid', 403);
        }
        if ($request->isMethod('post') && ! $request->isJson()) {
            return $this->deny($request, 'content_type_invalid', 415, 'invalid_request');
        }
        if ($request->isMethod('post') && (int) $request->header('Content-Length', '0') > (int) config('local-theme-relay.max_envelope_bytes')
            || $request->isMethod('post') && strlen($request->getContent()) > (int) config('local-theme-relay.max_envelope_bytes')) {
            return $this->deny($request, 'request_too_large', 413, 'relay_request_too_large');
        }
        if (! $bootstrap && ! preg_match('/\A[a-f0-9]{64}\z/', (string) $request->header('X-FTB-Tab-Key'))) {
            return $this->deny($request, 'tab_key_invalid', 403);
        }
        if (! $this->withinRateLimit($request)) {
            return $this->deny($request, 'rate_limited', 429, 'relay_rate_limited');
        }

        return $next($request);
    }

    private function sameOrigin(Request $request): bool
    {
        $origin = (string) config('local-theme-relay.origin');
        if ($request->headers->has('Origin')) {
            return hash_equals($origin, (string) $request->header('Origin'));
        }
        $referer = parse_url((string) $request->header('Referer'));
        if (is_array($referer) && isset($referer['scheme'], $referer['host'])
            && ! isset($referer['user'], $referer['pass'])) {
            $refererOrigin = $referer['scheme'].'://'.$referer['host']
                .(isset($referer['port']) ? ':'.$referer['port'] : '');

            return hash_equals($origin, $refererOrigin);
        }

        return $request->header('Sec-Fetch-Site') === 'same-origin';
    }

    private function withinRateLimit(Request $request): bool
    {
        $now = time();
        $bucket = (int) floor($now / 60);
        $rate = $request->session()->get('local-theme-relay-rate', ['bucket' => $bucket, 'count' => 0]);
        $count = ($rate['bucket'] ?? null) === $bucket ? (int) ($rate['count'] ?? 0) + 1 : 1;
        $request->session()->put('local-theme-relay-rate', ['bucket' => $bucket, 'count' => $count]);

        return $count <= 120;
    }

    private function deny(Request $request, string $reason, int $status, string $error = 'relay_unavailable'): Response
    {
        $response = response()->json(['error' => $error], $status);
        if (app()->environment(['local', 'testing'])) {
            $response->headers->set('X-FTB-Relay-Reason', $reason);
            $response->headers->set('X-FTB-Correlation-ID', 'ftb-relay-'.(string) Str::uuid());
        }

        return $response;
    }
}
