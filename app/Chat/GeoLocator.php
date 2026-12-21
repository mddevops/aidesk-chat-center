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

            $code = $record->country->isoCode ? strtoupper($record->country->isoCode) : null;
            $geo = ['country_code' => $code, 'country' => $record->country->name ? mb_substr($record->country->name, 0, 100) : null];
            if ($code === 'RU') {
                // Russia is shown in detail (region and city); other countries only by name.
                $city = $record->city->name ? trim(preg_replace('/\s*\(.*\)\s*$/u', '', $record->city->name) ?? '') : '';
                $region = $record->mostSpecificSubdivision->name ?: '';
                $city = $city !== '' ? RussianGeo::city($city) : null;
                $region = $region !== '' ? RussianGeo::region($region) : null;
                $geo['city'] = $city !== null ? mb_substr($city, 0, 100) : null;
                $geo['region'] = $region !== null && $region !== $city ? mb_substr($region, 0, 100) : null;
            }

            return array_filter($geo);
        } catch (Throwable) {
            return []; // Unknown address or damaged database: geography is optional.
        }
    }
}
