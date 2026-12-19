<?php

namespace App\Chat;

/** Names the channel a visitor came from. Pure functions over already sanitized visit data. */
class TrafficSource
{
    public const LABELS = [
        'direct' => 'Прямой переход', 'yandex' => 'Яндекс', 'google' => 'Google', 'telegram' => 'Telegram', 'max' => 'Max',
        'vk' => 'VK', 'avito' => 'Авито', 'referral' => 'Другой сайт', 'other' => 'Другой источник',
    ];

    private const PAID_MEDIUMS = ['cpc', 'ppc', 'cpm', 'cpv', 'cpa', 'paid', 'paidsocial', 'paid_social', 'paid-social', 'banner', 'display', 'context', 'retargeting', 'remarketing', 'ads'];

    private const PAID_HOSTS = ['yabs.yandex.ru', 'an.yandex.ru', 'direct.yandex.ru', 'googleads.g.doubleclick.net', 'www.googleadservices.com', 'ads.vk.com'];

    private const CLICK_SOURCES = ['yclid' => 'yandex', 'gclid' => 'google', 'vkclid' => 'vk'];

    /** @return array{key: string, paid: bool, host: ?string} */
    public static function classify(?string $landingUrl, ?string $referrer, ?array $utm, ?string $clickId = null): array
    {
        $landingHost = self::host($landingUrl);
        $referrerHost = self::host($referrer);
        if ($referrerHost !== null && $referrerHost === $landingHost) {
            $referrerHost = null; // Navigation inside the same site is not a source.
        }
        $tag = self::fromUtmSource(strtolower(trim((string) ($utm['source'] ?? ''))));
        $medium = strtolower(trim((string) ($utm['medium'] ?? '')));
        $paid = in_array($medium, self::PAID_MEDIUMS, true) || isset(self::CLICK_SOURCES[$clickId ?? '']) || ($referrerHost !== null && in_array($referrerHost, self::PAID_HOSTS, true));
        $key = $tag ?? self::CLICK_SOURCES[$clickId ?? ''] ?? self::fromHost($referrerHost);
        if ($key === null) {
            $key = ! empty($utm['source']) ? 'other' : ($referrerHost !== null ? 'referral' : 'direct');
        }

        return ['key' => $key, 'paid' => $paid && $key !== 'direct', 'host' => in_array($key, ['referral', 'other'], true) ? ($referrerHost ?? (isset($utm['source']) ? mb_substr((string) $utm['source'], 0, 120) : null)) : null];
    }

    /** Short name for badges and filters. */
    public static function label(string $key, bool $paid = false, ?string $host = null): string
    {
        if ($key === 'vk' && $paid) {
            return 'VK Ads';
        }
        if (in_array($key, ['referral', 'other'], true) && $host) {
            return $host;
        }

        return self::LABELS[$key] ?? self::LABELS['other'];
    }

    /** Operator-facing sentence like «Платный клик, источник Яндекс, кампания …, ключевое слово «…»». */
    public static function text(string $key, bool $paid, ?string $host, ?array $utm): string
    {
        $label = self::label($key, $paid, $host);
        $parts = [];
        if (! empty($utm['campaign'])) {
            $parts[] = 'кампания '.$utm['campaign'];
        }
        if (! empty($utm['term'])) {
            $parts[] = 'ключевое слово «'.$utm['term'].'»';
        }
        if (! empty($utm['content'])) {
            $parts[] = 'объявление '.mb_substr((string) $utm['content'], 0, 100);
        }
        $details = $parts ? ', '.implode(', ', $parts) : '';
        if ($key === 'direct' && ! $paid) {
            return 'Прямой переход'.$details;
        }

        return ($paid ? 'Платный клик, источник '.$label : 'Переход: '.$label).$details;
    }

    public static function describe(string $key, bool $paid, ?string $host, ?array $utm): array
    {
        return ['key' => $key, 'paid' => $paid, 'label' => self::label($key, $paid, $host), 'text' => self::text($key, $paid, $host, $utm)];
    }

    private static function fromUtmSource(string $source): ?string
    {
        return match (true) {
            $source === '' => null,
            str_contains($source, 'yandex') || $source === 'ya' || str_starts_with($source, 'ya_') || str_starts_with($source, 'ya.') => 'yandex',
            str_contains($source, 'google') || $source === 'adwords' => 'google',
            in_array($source, ['vk', 'vkontakte', 'vk_ads', 'vkads', 'vk-ads', 'vk.com'], true) || str_starts_with($source, 'vk_') => 'vk',
            in_array($source, ['tg', 'telegram', 't.me', 'telegram_ads', 'tgads'], true) => 'telegram',
            in_array($source, ['max', 'max.ru', 'max_messenger'], true) => 'max',
            str_contains($source, 'avito') => 'avito',
            default => null,
        };
    }

    private static function fromHost(?string $host): ?string
    {
        if ($host === null) {
            return null;
        }
        $is = fn (string ...$domains) => collect($domains)->contains(fn ($d) => $host === $d || str_ends_with($host, '.'.$d));

        return match (true) {
            $host === 'ya.ru' || (bool) preg_match('/(^|\.)yandex\.[a-z.]+$/', $host) => 'yandex',
            (bool) preg_match('/(^|\.)google\.[a-z.]+$/', $host) => 'google',
            $is('t.me', 'telegram.me', 'telegram.org') => 'telegram',
            $is('max.ru') => 'max',
            $is('vk.com', 'vk.ru', 'vk.me', 'vkontakte.ru') => 'vk',
            $is('avito.ru') => 'avito',
            default => null,
        };
    }

    private static function host(?string $url): ?string
    {
        $host = $url ? parse_url($url, PHP_URL_HOST) : null;

        return is_string($host) && $host !== '' ? strtolower($host) : null;
    }
}
