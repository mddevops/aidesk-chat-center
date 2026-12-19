<?php

namespace App\Http\Controllers\Chat;

use App\Chat\ChatException;
use App\Chat\VisitorTracker;
use App\Http\Controllers\Controller;
use App\Models\Widget;
use App\Models\WidgetVersion;
use App\Widgets\WidgetConfiguration;
use Illuminate\Http\Request;

/** Anonymous presence ping from the installed widget. Accepts only the site Origin and only when the published widget enables visitor tracking. */
class VisitBeaconController extends Controller
{
    public function store(Request $request)
    {
        $channel = $request->attributes->get('widget_channel');
        $data = $request->validate([
            'key' => ['required', 'string', 'regex:/^[A-Za-z0-9-]{16,64}$/'],
            'url' => ['required', 'string', 'max:2000'], 'title' => ['nullable', 'string', 'max:400'],
            'landing_url' => ['nullable', 'string', 'max:2000'], 'referrer' => ['nullable', 'string', 'max:2000'],
        ]);
        $widget = Widget::where('channel_id', $channel->id)->whereNotNull('published_version')->first();
        $version = $widget ? WidgetVersion::where('widget_id', $widget->id)->where('version', $widget->published_version)->first() : null;
        if (! $version || ! (WidgetConfiguration::normalize($version->configuration)['options']['track_visitors'] ?? false)) {
            throw new ChatException('tracking_disabled', 'Отслеживание посетителей для этого канала отключено.', 403);
        }
        VisitorTracker::record($channel, $request, $data['key'], $data);

        return response()->noContent();
    }
}
