<?php

namespace App\Http\Controllers\Chat;

use App\Chat\VisitorView;
use App\Http\Controllers\Controller;
use App\Models\Channel;
use App\Models\Conversation;
use App\Models\Visitor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class VisitorsController extends Controller
{
    private const LIMIT = 300;

    public function page()
    {
        Gate::authorize('visitors.view');

        return Inertia::render('Visitors/Index', ['channels' => Channel::where('kind', 'website')->orderBy('name')->get(['id', 'name'])]);
    }

    public function index(Request $request)
    {
        Gate::authorize('visitors.view');
        $data = $request->validate([
            'scope' => ['sometimes', Rule::in(['online', 'recent'])], 'q' => ['sometimes', 'nullable', 'string', 'max:100'],
            'channel_ids' => ['sometimes', 'array', 'max:50'], 'channel_ids.*' => ['integer'],
            'segments' => ['sometimes', 'array', 'max:5'], 'segments.*' => [Rule::in(['priority', 'returning', 'long', 'paid', 'no_dialog'])],
        ]);
        $user = $request->user();
        $since = ($data['scope'] ?? 'online') === 'recent' ? now()->subDay() : now()->subSeconds((int) config('chat.visitor_online_seconds'));
        $query = Visitor::with(['contact:id,name,phone', 'channel:id,name'])->where('last_seen_at', '>=', $since);
        if (! empty($data['channel_ids'])) {
            $query->whereIn('channel_id', $data['channel_ids']);
        }
        if (filled($data['q'] ?? null)) {
            $like = '%'.addcslashes(trim($data['q']), '%_\\').'%';
            $query->where(fn ($q) => $q->where('city', 'like', $like)->orWhere('region', 'like', $like)->orWhere('country', 'like', $like)->orWhere('current_title', 'like', $like)->orWhere('current_url', 'like', $like)
                ->orWhereHas('contact', fn ($c) => $c->where('name', 'like', $like)->orWhere('phone', 'like', $like)));
        }
        $total = (clone $query)->count();
        $visitors = $query->orderByDesc('last_seen_at')->limit(self::LIMIT)->get();

        // Dialogs are counted only among conversations this operator may see.
        $dialogs = [];
        if ($visitors->isNotEmpty()) {
            Conversation::visibleTo($user)->whereHas('visitorSession', fn ($s) => $s->whereIn('visitor_id', $visitors->pluck('id')))->with(['visitorSession:id,visitor_id', 'assignedUser:id,name'])->orderBy('id')->get(['id', 'status', 'assigned_user_id', 'visitor_session_id'])
                ->each(function ($conversation) use (&$dialogs) {
                    $slot = &$dialogs[$conversation->visitorSession->visitor_id];
                    $slot['count'] = ($slot['count'] ?? 0) + 1;
                    $slot['latest'] = ['id' => $conversation->id, 'status' => $conversation->status, 'assigned_user' => $conversation->assignedUser?->name];
                });
        }
        $showIp = $user->hasPermission('chat.manage');
        $rows = $visitors->map(fn ($visitor) => VisitorView::make($visitor, $dialogs[$visitor->id] ?? [], $showIp));
        foreach ($data['segments'] ?? [] as $segment) {
            $rows = $rows->filter(fn ($row) => match ($segment) {
                'priority' => $row['interest'] === 'high', 'returning' => $row['visits_count'] > 1, 'long' => $row['duration_seconds'] >= 180,
                'paid' => $row['source']['paid'], 'no_dialog' => $row['dialogs'] === 0,
            });
        }

        return response()->json(['data' => $rows->sortBy([['online', 'desc'], ['last_seen_at', 'desc']])->values(), 'meta' => ['total' => $total, 'limit' => self::LIMIT, 'online_total' => Visitor::where('last_seen_at', '>=', now()->subSeconds((int) config('chat.visitor_online_seconds')))->count()]]);
    }
}
