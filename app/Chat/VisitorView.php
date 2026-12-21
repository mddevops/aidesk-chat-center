<?php

namespace App\Chat;

use App\Models\Visitor;

/** Operator-facing representation of a Visitor row, including the transparent interest heuristic. */
class VisitorView
{
    public static function online(Visitor $visitor): bool
    {
        return $visitor->last_seen_at->gte(now()->subSeconds((int) config('chat.visitor_online_seconds')));
    }

    public static function duration(Visitor $visitor): int
    {
        return max(0, (int) $visitor->visit_started_at->diffInSeconds(self::online($visitor) ? now() : $visitor->last_seen_at));
    }

    /** Points: paid click, returning, 3+ pages, 3+ minutes, identified (+2), has a dialog (+2). 4+ high, 2-3 medium. */
    public static function interest(Visitor $visitor, int $duration, int $dialogs): string
    {
        $score = ($visitor->is_paid ? 1 : 0) + ($visitor->visits_count > 1 ? 1 : 0) + ($visitor->pages_in_visit >= 3 ? 1 : 0) + ($duration >= 180 ? 1 : 0) + ($visitor->contact_id ? 2 : 0) + ($dialogs > 0 ? 2 : 0);

        return $score >= 4 ? 'high' : ($score >= 2 ? 'medium' : 'low');
    }

    public static function source(Visitor $visitor): array
    {
        return TrafficSource::describe($visitor->source_key, (bool) $visitor->is_paid, $visitor->source_host, $visitor->utm);
    }

    public static function make(Visitor $visitor, array $dialogs, bool $showIp): array
    {
        $duration = self::duration($visitor);
        $count = $dialogs['count'] ?? 0;

        return [
            'id' => $visitor->public_id, 'online' => self::online($visitor), 'name' => $visitor->contact?->name,
            'channel' => $visitor->channel?->only('id', 'name'),
            'started_at' => $visitor->visit_started_at->toISOString(), 'first_seen_at' => $visitor->first_seen_at->toISOString(), 'last_seen_at' => $visitor->last_seen_at->toISOString(), 'duration_seconds' => $duration,
            'current_url' => $visitor->current_url, 'current_title' => $visitor->current_title, 'landing_url' => $visitor->landing_url, 'referrer' => $visitor->referrer, 'utm' => $visitor->utm ?: null,
            'visits_count' => $visitor->visits_count, 'pages_in_visit' => $visitor->pages_in_visit,
            'source' => self::source($visitor), 'device' => VisitContext::deviceOf($visitor->user_agent),
            'geo' => ['country_code' => $visitor->country_code, 'country' => $visitor->country, 'region' => $visitor->region, 'city' => $visitor->city],
            'ip' => $showIp ? $visitor->ip : null,
            'interest' => self::interest($visitor, $duration, $count),
            'dialogs' => $count, 'conversation' => $dialogs['latest'] ?? null,
            'contact' => $visitor->contact?->only('name', 'phone'),
        ];
    }
}
