<?php

namespace App\Providers;

use App\Models\Conversation;
use App\Models\Department;
use App\Models\Showroom;
use App\Models\Site;
use App\Policies\ConversationPolicy;
use App\Policies\DirectoryPolicy;
use App\Tenancy\TenantContext;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->scoped(TenantContext::class, fn () => new TenantContext);
    }

    public function boot(): void
    {
        Gate::policy(Conversation::class, ConversationPolicy::class);
        foreach (['chat.view', 'chat.reply', 'chat.manage', 'visitors.view'] as $permission) {
            Gate::define($permission, fn ($user) => $user->hasPermission($permission));
        }
        RateLimiter::for('login', function ($request) {
            $email = $request->input('email');
            $account = is_string($email) ? Str::lower(trim($email)) : '';

            return [
                Limit::perMinute(60)->by('ip:'.$request->ip()),
                Limit::perMinute(20)->by('account:'.$request->ip().'|'.hash('sha256', $account)),
            ];
        });
        RateLimiter::for('operator-api', fn ($request) => Limit::perMinute($request->isMethod('GET') ? 600 : 120)->by(($request->user()?->id ?? $request->ip()).'|'.($request->isMethod('GET') ? 'read' : 'write')));
        // Visitor limits live in config/chat.php. Each endpoint is capped per browser session and per IP+channel,
        // so neither one noisy tab nor a script opening many sessions can flood the queue or the database.
        $ip = fn ($request) => $request->ip().'|'.$request->route('channelPublicId');
        $session = fn ($request) => (string) $request->attributes->get('visitor_session')?->id;
        RateLimiter::for('widget-sessions', fn ($request) => [
            Limit::perMinute(config('chat.limits.sessions_per_minute'))->by('s:'.$ip($request)),
            Limit::perHour(config('chat.limits.sessions_per_hour'))->by('sh:'.$ip($request)),
        ]);
        RateLimiter::for('widget-visits', fn ($request) => [Limit::perMinute(120)->by($request->ip().'|'.$request->route('channelPublicId')), Limit::perMinute(12)->by((string) $request->input('key'))]);
        RateLimiter::for('widget-identify', fn ($request) => [Limit::perMinute(10)->by($session($request)), Limit::perMinute(30)->by('i:'.$ip($request))]);
        RateLimiter::for('widget-messages', fn ($request) => [
            Limit::perMinute(config('chat.limits.messages_per_minute'))->by('m:'.$session($request)),
            Limit::perDay(config('chat.limits.messages_per_day'))->by('md:'.$session($request)),
            Limit::perMinute(config('chat.limits.messages_per_ip_minute'))->by('mi:'.$ip($request)),
            Limit::perHour(config('chat.limits.messages_per_ip_hour'))->by('mih:'.$ip($request)),
        ]);
        RateLimiter::for('chat-uploads', fn ($request) => $request->attributes->get('visitor_session')
            ? [Limit::perMinute(config('chat.limits.uploads_per_minute'))->by('u:'.$session($request)), Limit::perMinute(config('chat.limits.uploads_per_ip_minute'))->by('ui:'.$ip($request))]
            : Limit::perMinute(10)->by('operator:'.$request->user()?->id));
        RateLimiter::for('widget-read', fn ($request) => [
            Limit::perMinute(config('chat.limits.reads_per_minute'))->by('r:'.$session($request)),
            Limit::perMinute(config('chat.limits.reads_per_ip_minute'))->by('ri:'.$ip($request)),
        ]);
        RateLimiter::for('widget-receipts', fn ($request) => [
            Limit::perMinute(config('chat.limits.receipts_per_minute'))->by('c:'.$session($request)),
            Limit::perMinute(config('chat.limits.reads_per_ip_minute'))->by('ci:'.$ip($request)),
        ]);
        RateLimiter::for('widget-downloads', fn ($request) => Limit::perMinute(config('chat.limits.downloads_per_minute'))->by('d:'.$session($request)));

        foreach (['organization.manage', 'directory.manage', 'team.manage'] as $permission) {
            Gate::define($permission, fn ($user) => $user->hasPermission($permission));
        }
        foreach ([Showroom::class, Site::class, Department::class] as $model) {
            Gate::policy($model, DirectoryPolicy::class);
        }
    }
}
