<?php

namespace App\Chat;

use App\Models\Channel;
use App\Models\Visitor;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Upserts the anonymous presence record of a browser and decides when a new visit starts. */
class VisitorTracker
{
    public static function record(Channel $channel, Request $request, string $key, array $data): Visitor
    {
        $hash = hash('sha256', $key);
        try {
            return DB::transaction(fn () => self::apply($channel, $request, $hash, $data), 3);
        } catch (UniqueConstraintViolationException) {
            // Two first beacons of the same browser raced; the row exists now.
            return DB::transaction(fn () => self::apply($channel, $request, $hash, $data), 3);
        }
    }

    private static function apply(Channel $channel, Request $request, string $hash, array $data): Visitor
    {
        $now = now();
        $url = VisitContext::page($data['url'] ?? null);
        $title = isset($data['title']) && is_string($data['title']) ? mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]/u', '', $data['title']) ?? ''), 0, 200) : null;
        $visitor = Visitor::where('channel_id', $channel->id)->where('key_hash', $hash)->lockForUpdate()->first();
        $newVisit = ! $visitor || $visitor->last_seen_at->lt($now->copy()->subMinutes((int) config('chat.visit_gap_minutes')));
        $ip = $request->ip();

        if ($newVisit) {
            $context = VisitContext::extract($data['landing_url'] ?? $data['url'] ?? null, $data['referrer'] ?? null);
            $context['landing_url'] ??= $url;
            $source = TrafficSource::classify($context['landing_url'], $context['referrer'], $context['utm'], $context['click_id']);
            $fresh = [
                'visit_started_at' => $now, 'pages_in_visit' => 1, 'landing_url' => $context['landing_url'], 'referrer' => $context['referrer'], 'utm' => $context['utm'], 'click_id' => $context['click_id'],
                'source_key' => $source['key'], 'is_paid' => $source['paid'], 'source_host' => $source['host'],
            ];
            if ($visitor) {
                $visitor->fill($fresh)->visits_count++;
            } else {
                $visitor = new Visitor(['channel_id' => $channel->id, 'key_hash' => $hash, 'first_seen_at' => $now, 'visits_count' => 1, ...$fresh]);
            }
        } elseif ($url !== null && $url !== $visitor->current_url) {
            $visitor->pages_in_visit++;
        }

        $visitor->channel_id = $channel->id;
        $visitor->fill(['last_seen_at' => $now, 'current_url' => $url ?? $visitor->current_url, 'current_title' => $title ?: ($url !== $visitor->current_url ? null : $visitor->current_title), 'user_agent' => VisitContext::userAgent($request), 'ip' => $ip]);
        if ($newVisit || ! $visitor->country_code || $visitor->ip !== $visitor->getOriginal('ip')) {
            $visitor->fill(GeoLocator::lookup($ip) + ['country_code' => null, 'country' => null, 'region' => null, 'city' => null]);
        }
        $visitor->save();

        return $visitor;
    }
}
