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
}
