<?php

namespace App\Chat;

use Illuminate\Validation\ValidationException;

/** Public car listing attached to a visitor message: photo URL, title and price from the website button. */
class CarCard
{
    public const TYPE = 'car';

    /**
     * @param  array<string, mixed>|null  $input
     * @return array{type: string, name: string, price: string|null, image: string|null, url: string|null}|null
     */
    public static function normalize(?array $input): ?array
    {
        if ($input === null) {
            return null;
        }

        $name = self::text($input['name'] ?? null, 200);
        if ($name === '') {
            throw ValidationException::withMessages(['card.name' => 'Укажите название автомобиля.']);
        }

        $price = self::text($input['price'] ?? null, 80);
        $image = self::url($input['image'] ?? null, 'card.image');
        $url = self::url($input['url'] ?? null, 'card.url');

        return [
            'type' => self::TYPE,
            'name' => $name,
            'price' => $price !== '' ? $price : null,
            'image' => $image,
            'url' => $url,
        ];
    }

    /** @param  array{type: string, name: string, price: string|null, image: string|null, url: string|null}  $card */
    public static function caption(array $card): string
    {
        return $card['price'] ? $card['name']."\n".$card['price'] : $card['name'];
    }

    private static function text(mixed $value, int $max): string
    {
        if ($value === null) {
            return '';
        }
        if (! is_string($value) && ! is_numeric($value)) {
            throw ValidationException::withMessages(['card' => 'Некорректные данные автомобиля.']);
        }
        $text = trim(preg_replace('/\s+/u', ' ', (string) $value) ?? '');
        if (mb_strlen($text) > $max) {
            throw ValidationException::withMessages(['card' => 'Слишком длинные данные автомобиля.']);
        }

        return $text;
    }

    private static function url(mixed $value, string $field): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (! is_string($value)) {
            throw ValidationException::withMessages([$field => 'Некорректная ссылка.']);
        }
        $url = trim($value);
        if ($url === '' || strlen($url) > 2000) {
            throw ValidationException::withMessages([$field => 'Некорректная ссылка.']);
        }
        $parts = parse_url($url);
        $scheme = strtolower($parts['scheme'] ?? '');
        if (! in_array($scheme, ['http', 'https'], true) || empty($parts['host']) || isset($parts['user']) || isset($parts['pass'])) {
            throw ValidationException::withMessages([$field => 'Разрешены только обычные http(s)-ссылки без логина.']);
        }

        return $url;
    }
}
