<?php

namespace App\Widgets;

use App\Chat\ChatException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

/** Server-side Google reCAPTCHA v3 verification. The secret never leaves the server. */
class Captcha
{
    public function passes(string $secret, string $token, float $threshold, ?string $ip): bool
    {
        if ($token === '') {
            return false;
        }
        try {
            $response = Http::asForm()->timeout(5)->post('https://www.google.com/recaptcha/api/siteverify', array_filter(['secret' => $secret, 'response' => $token, 'remoteip' => $ip]));
        } catch (ConnectionException) {
            throw new ChatException('captcha_unavailable', 'Не удалось проверить защиту от спама. Повторите позже.', 503);
        }
        if ($response->failed()) {
            throw new ChatException('captcha_unavailable', 'Не удалось проверить защиту от спама. Повторите позже.', 503);
        }

        return $response->json('success') === true && $response->json('action') === 'identify' && (float) $response->json('score', 0) >= $threshold;
    }
}
