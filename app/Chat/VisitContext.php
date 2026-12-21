<?php

namespace App\Chat;

use App\Models\VisitorSession;
use Illuminate\Http\Request;

/** Captures and describes the visitor's browsing context without storing query strings, fragments or full user-agent text elsewhere. */
class VisitContext
{
    private const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

    /** Ad-network click identifiers: only their presence is kept, the values are personal tracking data. */
    private const CLICK_IDS = ['yclid', 'gclid', 'vkclid'];

    public static function capture(Request $request): array
    {
        $context = self::extract($request->input('landing_url'), $request->input('referrer'));
        unset($context['click_id']);

        $ip = $request->ip();

        return [...$context, 'user_agent' => self::userAgent($request), 'ip' => $ip] + GeoLocator::lookup($ip);
    }

    /** Sanitized landing/referrer addresses, utm tags and the kind of ad click id (never its value). */
    public static function extract(mixed $landingUrl, mixed $referrer): array
    {
        $utm = [];
        $clickId = null;
        $landing = self::parse($landingUrl, $utm, $clickId);

        return ['landing_url' => $landing, 'referrer' => self::parse($referrer), 'utm' => $utm ?: null, 'click_id' => $clickId];
    }

    public static function userAgent(Request $request): ?string
    {
        return ($agent = $request->userAgent()) ? mb_substr(self::clean($agent), 0, 255) : null;
    }

    /** Page address without query string or fragment; null when it is not an http(s) URL. */
    public static function page(mixed $value): ?string
    {
        return self::parse($value);
    }

    public static function describe(VisitorSession $session): array
    {
        return self::deviceOf($session->user_agent) + ['landing_url' => $session->landing_url, 'referrer' => $session->referrer, 'utm' => $session->utm ?: null, 'started_at' => $session->created_at?->toISOString()];
    }

    /** Browser, operating system and device class from a user-agent string. */
    public static function deviceOf(?string $agent): array
    {
        $agent = (string) $agent;
        $browser = match (true) {
            str_contains($agent, 'YaBrowser') => 'Яндекс Браузер',
            str_contains($agent, 'Edg/') => 'Edge',
            str_contains($agent, 'OPR/') || str_contains($agent, 'Opera') => 'Opera',
            str_contains($agent, 'Firefox/') => 'Firefox',
            str_contains($agent, 'Chrome/') || str_contains($agent, 'CriOS/') => 'Chrome',
            str_contains($agent, 'Safari/') => 'Safari',
            default => null,
        };
        $os = match (true) {
            str_contains($agent, 'Windows') => 'Windows',
            str_contains($agent, 'Android') => 'Android',
            str_contains($agent, 'iPhone') || str_contains($agent, 'iPad') => 'iOS',
            str_contains($agent, 'Mac OS X') => 'macOS',
            str_contains($agent, 'Linux') => 'Linux',
            default => null,
        };
        $device = match (true) {
            $agent === '' => null,
            str_contains($agent, 'iPad') || str_contains($agent, 'Tablet') => 'tablet',
            str_contains($agent, 'Mobi') || str_contains($agent, 'iPhone') || str_contains($agent, 'Android') => 'mobile',
            default => 'desktop',
        };

        return ['browser' => $browser, 'os' => $os, 'device' => $device];
    }

    private static function parse(mixed $value, ?array &$utm = null, ?string &$clickId = null): ?string
    {
        if (! is_string($value) || ($value = trim($value)) === '' || strlen($value) > 2000) {
            return null;
        }
        $parts = parse_url($value);
        if (! $parts || ! in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true) || empty($parts['host'])) {
            return null;
        }
        if ($utm !== null && ! empty($parts['query'])) {
            parse_str($parts['query'], $query);
            foreach (self::CLICK_IDS as $param) {
                if (! empty($query[$param])) {
                    $clickId = $param;
                    break;
                }
            }
            foreach (self::UTM as $key) {
                if (isset($query[$key]) && is_string($query[$key]) && ($tag = trim(self::clean($query[$key]))) !== '') {
                    $utm[substr($key, 4)] = mb_substr($tag, 0, 100);
                }
            }
        }

        return mb_substr(strtolower($parts['scheme']).'://'.strtolower($parts['host']).(isset($parts['port']) ? ':'.$parts['port'] : '').($parts['path'] ?? ''), 0, 600);
    }

    private static function clean(string $value): string
    {
        return preg_replace('/[\x00-\x1F\x7F]/u', '', $value) ?? '';
    }
}
