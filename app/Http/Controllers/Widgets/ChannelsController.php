<?php

namespace App\Http\Controllers\Widgets;

use App\Http\Controllers\Controller;
use App\Models\Channel;
use App\Models\Conversation;
use App\Models\OperatorState;
use App\Models\Site;
use App\Models\User;
use App\Models\Widget;
use App\Models\WidgetVersion;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

/** «Каналы связи»: overview of every site channel with its operators and weekly activity. */
class ChannelsController extends Controller
{
    public function page(Request $request)
    {
        Gate::authorize('create', Widget::class);
        $user = $request->user();
        $sites = Site::orderBy('name')->get(['id', 'name', 'origin', 'showroom_id']);
        $channels = Channel::where('kind', 'website')->whereIn('site_id', $sites->pluck('id'))->get()->keyBy('site_id');
        $widgets = Widget::whereIn('site_id', $sites->pluck('id'))->get()->keyBy('site_id');
        $versions = WidgetVersion::whereIn('widget_id', $widgets->pluck('id'))->get(['widget_id', 'version', 'configuration'])
            ->groupBy('widget_id')->map(fn ($rows) => $rows->keyBy('version'));

        $operators = User::where('organization_id', $user->organization_id)->where('is_active', true)->whereIn('role', ['owner', 'admin', 'supervisor', 'operator'])->orderBy('name')->get(['id', 'name', 'avatar_seed']);
        $online = OperatorState::whereIn('user_id', $operators->pluck('id'))->where('status', 'available')->where('heartbeat_at', '>=', now()->subSeconds(90))->pluck('user_id')->all();

        $since = now()->subDays(6)->startOfDay();
        $perDay = Conversation::visibleTo($user)->where('created_at', '>=', $since)->selectRaw('channel_id, DATE(created_at) as day, count(*) as total')->groupBy('channel_id', 'day')->get()->groupBy('channel_id');
        $pending = Conversation::visibleTo($user)->where('status', 'pending')->selectRaw('channel_id, count(*) as total')->groupBy('channel_id')->pluck('total', 'channel_id');

        return Inertia::render('Settings/Channels', ['channels' => $sites->map(function (Site $site) use ($channels, $widgets, $versions, $operators, $online, $perDay, $pending, $since) {
            $channel = $channels->get($site->id);
            $widget = $widgets->get($site->id);
            $published = $widget?->published_version ? $versions->get($widget->id)?->get($widget->published_version) : null;
            $selected = collect($published?->configuration['operators']['user_ids'] ?? [])->map(fn ($id) => (int) $id);
            $assigned = $selected->isEmpty() ? $operators : $operators->whereIn('id', $selected->all());
            $days = $channel ? $perDay->get($channel->id, collect())->pluck('total', 'day') : collect();
            $activity = collect(range(0, 6))->map(fn ($offset) => (int) ($days[$since->copy()->addDays($offset)->toDateString()] ?? 0))->all();

            return [
                'site' => ['id' => $site->id, 'name' => $site->name, 'origin' => $site->origin],
                'channel' => $channel ? ['id' => $channel->id, 'name' => $channel->name] : null,
                'published_version' => $widget?->published_version,
                'tracking' => (bool) ($published?->configuration['options']['track_visitors'] ?? false),
                'restricted' => $selected->isNotEmpty(),
                'operators' => $assigned->values()->map(fn ($operator) => ['id' => $operator->id, 'name' => $operator->name, 'avatar_url' => $operator->avatarUrl(), 'online' => in_array($operator->id, $online, true)])->all(),
                'activity' => $activity,
                'week_total' => array_sum($activity),
                'pending' => (int) ($channel ? ($pending[$channel->id] ?? 0) : 0),
            ];
        })->values()]);
    }
}
