<?php

use App\Chat\TrafficSource;

it('names the traffic source from referrer, utm tags and ad click ids', function (?string $landing, ?string $referrer, ?array $utm, ?string $click, string $key, bool $paid) {
    $source = TrafficSource::classify($landing, $referrer, $utm, $click);
    expect($source['key'])->toBe($key)->and($source['paid'])->toBe($paid);
})->with([
    'direct' => ['https://dealer.example/', null, null, null, 'direct', false],
    'own site is not a source' => ['https://dealer.example/cars', 'https://dealer.example/', null, null, 'direct', false],
    'yandex search' => ['https://dealer.example/', 'https://yandex.ru/search/', null, null, 'yandex', false],
    'yandex other tld' => ['https://dealer.example/', 'https://www.yandex.com.tr/', null, null, 'yandex', false],
    'google search' => ['https://dealer.example/', 'https://www.google.com/', null, null, 'google', false],
    'telegram link' => ['https://dealer.example/', 'https://t.me/channel', null, null, 'telegram', false],
    'max messenger' => ['https://dealer.example/', 'https://max.ru/', null, null, 'max', false],
    'vk' => ['https://dealer.example/', 'https://away.vk.com/', null, null, 'vk', false],
    'avito' => ['https://dealer.example/', 'https://www.avito.ru/rostov/avto', null, null, 'avito', false],
    'yandex direct by click id' => ['https://dealer.example/', null, null, 'yclid', 'yandex', true],
    'yandex direct by utm' => ['https://dealer.example/', 'https://yandex.ru/', ['source' => 'yandex', 'medium' => 'cpc', 'campaign' => 'x'], null, 'yandex', true],
    'yandex direct by ya_ prefix' => ['https://dealer.example/', null, ['source' => 'ya_mktov', 'medium' => 'cpc'], null, 'yandex', true],
    'google ads' => ['https://dealer.example/', null, null, 'gclid', 'google', true],
    'vk ads' => ['https://dealer.example/', null, ['source' => 'vk', 'medium' => 'cpc'], null, 'vk', true],
    'telegram ads by utm' => ['https://dealer.example/', null, ['source' => 'tg', 'medium' => 'paid'], null, 'telegram', true],
    'organic utm without medium' => ['https://dealer.example/', null, ['source' => 'telegram'], null, 'telegram', false],
    'unknown utm source' => ['https://dealer.example/', null, ['source' => 'newsletter'], null, 'other', false],
    'other site' => ['https://dealer.example/', 'https://blog.example.org/post', null, null, 'referral', false],
]);

it('builds short labels and operator-facing sentences', function () {
    expect(TrafficSource::label('vk', true))->toBe('VK Ads')->and(TrafficSource::label('vk'))->toBe('VK')
        ->and(TrafficSource::label('referral', false, 'blog.example.org'))->toBe('blog.example.org');
    expect(TrafficSource::text('yandex', true, null, ['campaign' => 'winter', 'term' => '---autotargeting', 'content' => '717090045']))
        ->toBe('Платный клик, источник Яндекс, кампания winter, ключевое слово «---autotargeting», объявление 717090045');
    expect(TrafficSource::text('direct', false, null, null))->toBe('Прямой переход')
        ->and(TrafficSource::text('telegram', false, null, null))->toBe('Переход: Telegram');
});
