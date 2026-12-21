<?php

namespace App\Http\Controllers\Widgets;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Organization;
use App\Models\Site;
use App\Models\Widget;
use App\Models\WidgetVersion;
use App\Widgets\Presence;
use App\Widgets\WidgetConfiguration;
use Illuminate\Http\Request;

class PublicWidgetController extends Controller
{
    public function configuration(Request $request)
    {
        [$widget, $version] = $this->published($request);

        return response()->json(['data' => ['configuration' => $this->resolvedConfiguration($request, $version), 'version' => $version->version, 'channel_public_id' => $request->attributes->get('widget_channel')->public_id]]);
    }

    private function published(Request $request): array
    {
        $widget = Widget::where('channel_id', $request->attributes->get('widget_channel')->id)->whereNotNull('published_version')->firstOrFail();

        return [$widget, WidgetVersion::where('widget_id', $widget->id)->where('version', $widget->published_version)->firstOrFail()];
    }

    private function resolvedConfiguration(Request $request, WidgetVersion $version): array
    {
        $stored = WidgetConfiguration::normalize($version->configuration);
        $online = Presence::onlineCount((int) $version->organization_id, $stored['operators']['user_ids']) > 0;

        return [
            ...WidgetConfiguration::forVisitor($stored),
            'departments' => Department::whereIn('id', $stored['department_ids'])->orderBy('name')->get(['id', 'name'])->toArray(),
            'online' => $online,
            'agent' => $online && ($stored['options']['show_agent'] ?? true) ? Presence::agent((int) $version->organization_id, $stored['operators']['user_ids'], (int) $request->attributes->get('widget_channel')->id) : null,
            'consent_url' => $stored['consents']['personal']['type'] === 'custom' ? $stored['consents']['personal']['url'] : url('/widget/v1/channels/'.$request->attributes->get('widget_channel')->public_id.'/consent'),
        ];
    }

    public function frame(Request $request)
    {
        [$widget, $version] = $this->published($request);
        $origin = Site::findOrFail($widget->site_id)->origin;

        return response()->view('widget', ['configuration' => $this->resolvedConfiguration($request, $version), 'channel' => $request->attributes->get('widget_channel')->public_id, 'parentOrigin' => $origin])
            ->header('Content-Security-Policy', "frame-ancestors {$origin}; object-src 'none'; base-uri 'none'")
            ->header('Referrer-Policy', 'no-referrer')
            ->header('X-Content-Type-Options', 'nosniff');
    }

    /** Standard personal-data agreement for the published channel. Uses the company data entered in the channel, otherwise the organization name. */
    public function consent(Request $request)
    {
        [, $version] = $this->published($request);
        $personal = WidgetConfiguration::normalize($version->configuration)['consents']['personal'];

        $company = trim($personal['company']) !== '' ? $personal['company'] : (string) Organization::query()->whereKey($version->organization_id)->value('name');

        return response()->view('widget-consent', ['company' => $company, 'address' => trim($personal['address'])])
            ->header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'")
            ->header('Referrer-Policy', 'no-referrer')
            ->header('X-Content-Type-Options', 'nosniff');
    }
}
