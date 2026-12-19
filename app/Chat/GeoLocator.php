<?php

namespace App\Chat;

use GeoIp2\Database\Reader;
use Throwable;

/** City/country lookup in a local MaxMind-format database (DB-IP Lite). Returns [] when the database is absent or the address is not public. */
class GeoLocator
{
    private static ?Reader $reader = null;

    private static ?string $loaded = null;

    public static function lookup(?string $ip): array
    {
        if (! $ip || ! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
            return [];
        }
        $path = (string) config('chat.geoip_path');
        if ($path === '' || ! is_file($path)) {
            return [];
        }
        try {
            if (self::$reader === null || self::$loaded !== $path) {
                self::$reader = new Reader($path, ['ru', 'en']);
                self::$loaded = $path;
            }
            $record = self::$reader->city($ip);

            return array_filter([
                'country_code' => $record->country->isoCode ? strtoupper($record->country->isoCode) : null,
                'country' => $record->country->name ? mb_substr($record->country->name, 0, 100) : null,
                'city' => $record->city->name ? mb_substr(trim(preg_replace('/\s*\(.*\)\s*$/u', '', $record->city->name) ?? ''), 0, 100) : null,
            ]);
        } catch (Throwable) {
            return []; // Unknown address or damaged database: geography is optional.
        }
    }
}
