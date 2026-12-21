<?php

namespace App\Widgets;

use App\Models\OperatorState;
use App\Models\User;

class Presence
{
    /** Operators who are available and sent a heartbeat recently. $assigned = [] means everyone in the tenant. */
    public static function onlineCount(int $organizationId, array $assigned = []): int
    {
        $users = User::where('organization_id', $organizationId)->where('is_active', true)->whereIn('role', ['owner', 'admin', 'supervisor', 'operator']);
        if ($assigned !== []) {
            $users->whereIn('id', $assigned);
        }

        return OperatorState::where('organization_id', $organizationId)->whereIn('user_id', $users->select('id'))->where('status', 'available')->where('heartbeat_at', '>=', now()->subSeconds(90))->count();
    }

    /**
     * The consultant shown in the widget window: one of the operators who are online now. Only the first name and a photo
     * are public. The choice is stable for ten minutes and differs between channels, so the card does not flicker on every refresh.
     *
     * @return array{name: string, avatar_url: ?string}|null
     */
    public static function agent(int $organizationId, array $assigned, int $channelId): ?array
    {
        $users = User::where('organization_id', $organizationId)->where('is_active', true)->whereIn('role', ['owner', 'admin', 'supervisor', 'operator']);
        if ($assigned !== []) {
            $users->whereIn('id', $assigned);
        }
        $ids = OperatorState::where('organization_id', $organizationId)->whereIn('user_id', $users->select('id'))->where('status', 'available')
            ->where('heartbeat_at', '>=', now()->subSeconds(90))->orderBy('user_id')->pluck('user_id')->all();
        if ($ids === []) {
            return null;
        }
        $agent = User::find($ids[crc32($channelId.':'.intdiv(now()->getTimestamp(), 600)) % count($ids)]);
        $name = preg_split('/\s+/u', trim((string) $agent?->name))[0] ?? '';
        if ($agent === null || $name === '') {
            return null;
        }

        return ['name' => mb_substr($name, 0, 40), 'avatar_url' => $agent->publicAvatarUrl()];
    }
}
