<?php

use App\Chat\GeoLocator;
use App\Chat\RussianGeo;

it('translates Russian regions and cities and keeps unknown names unchanged', function () {
    expect(RussianGeo::region('Krasnodar Krai'))->toBe('Краснодарский край')
        ->and(RussianGeo::region("Leningradskaya Oblast'"))->toBe('Ленинградская область')
        ->and(RussianGeo::city('Kazan’'))->toBe('Казань')
        ->and(RussianGeo::city("Noril'sk"))->toBe('Норильск')
        ->and(RussianGeo::city('Tiny Village'))->toBe('Tiny Village')
        ->and(RussianGeo::region(null))->toBeNull();
});

it('shows region and city only for Russia and just the country elsewhere', function () {
    if (! is_file((string) config('chat.geoip_path'))) {
        $this->markTestSkipped('GeoIP database is not installed.');
    }
    $russia = GeoLocator::lookup('178.34.0.1');
    expect($russia['country_code'])->toBe('RU')->and($russia['country'])->toBe('Россия')->and($russia['city'])->toBe('Краснодар')->and($russia['region'])->toBe('Краснодарский край');
    $moscow = GeoLocator::lookup('77.88.55.88');
    expect($moscow['city'])->toBe('Москва')->and($moscow)->not->toHaveKey('region');
    $abroad = GeoLocator::lookup('8.8.8.8');
    expect($abroad['country_code'])->toBe('US')->and($abroad)->not->toHaveKeys(['city', 'region']);
    expect(GeoLocator::lookup('10.0.0.1'))->toBe([]);
});
