<?php

namespace App\Chat;

use App\Models\Conversation;
use App\Models\ConversationPin;
use App\Models\ConversationRead;
use App\Models\Message;
use App\Models\User;
use App\Models\VisitorSession;
use Illuminate\Support\Facades\Gate;

class ConversationPayload
{
    public static function make(Conversation $conversation, User $user, bool $detail = false): array
    {
        $read = $conversation->getAttribute('last_read_sequence') ?? ConversationRead::where('conversation_id', $conversation->id)->where('user_id', $user->id)->value('last_read_sequence') ?? 0;
        $unread = $conversation->getAttribute('unread_count') ?? Message::where('conversation_id', $conversation->id)->where('sender_type', 'visitor')->where('kind', 'message')->where('sequence', '>', $read)->count();
        $gate = Gate::forUser($user);
        $pinned = array_key_exists('pinned_at', $conversation->getAttributes()) ? $conversation->getAttribute('pinned_at') !== null : ConversationPin::where('conversation_id', $conversation->id)->where('user_id', $user->id)->exists();
        $participant = $detail && $gate->allows('participates', $conversation);
        $open = $conversation->status !== 'closed';

        return [...$conversation->only('id', 'public_id', 'status', 'assigned_user_id', 'department_id', 'last_sequence', 'last_message_at', 'version'),
            'contact' => $conversation->contact->only('id', 'name', 'phone', 'email'),
            'rating' => $conversation->rating?->only('scale', 'score', 'comment'),
            'channel' => $conversation->channel->only('id', 'name', 'kind'),
            'assigned_user' => $conversation->assignedUser?->only('id', 'name'),
            'department' => $conversation->department?->only('id', 'name'),
            'preview' => $conversation->latestMessage ? mb_substr($conversation->latestMessage->body, 0, 160) : '',
            'preview_kind' => $conversation->latestMessage?->kind,
            'last_sender' => $conversation->latestMessage?->sender_type, 'created_at' => $conversation->created_at?->toISOString(),
            'avatar_seed' => $conversation->visitorSession?->visitor?->public_id ?? $conversation->visitorSession?->public_id ?? 'contact-'.$conversation->contact_id,
            'visit' => $detail && $conversation->visitorSession ? self::visit($conversation->visitorSession, $user) : null,
            'last_read_sequence' => (int) $read, 'unread_count' => (int) $unread,
            'pinned' => $pinned,
            'participants' => $detail ? $conversation->participants()->with('user:id,name,avatar_path,avatar_seed')->get()->map(fn ($row) => ['id' => $row->user_id, 'name' => $row->user?->name, 'avatar_url' => $row->user?->avatarUrl()])->all() : [],
            'permissions' => ['invite' => $gate->allows('reply', $conversation) && $open, 'leave' => $open && ($participant || ($conversation->assigned_user_id !== null && (int) $conversation->assigned_user_id === $user->id)), 'is_participant' => $participant, 'spam' => $gate->allows('reply', $conversation) && $open, 'reply' => $gate->allows('reply', $conversation) && $conversation->status !== 'closed', 'read' => $gate->allows('reply', $conversation), 'accept' => $gate->allows('accept', $conversation) && $conversation->status === 'pending' && $conversation->assigned_user_id === null, 'assign' => $gate->allows('assign', $conversation), 'transition' => $gate->allows('transition', $conversation)],
        ];
    }

    /** Visit card for one conversation: browsing context, named source, and presence data when the browser is linked to a Visitor record. */
    private static function visit(VisitorSession $session, User $user): array
    {
        $visit = VisitContext::describe($session);
        $visitor = $session->visitor;
        if ($visitor) {
            $visit['source'] = VisitorView::source($visitor);
            $visit['landing_url'] = $visitor->landing_url ?? $visit['landing_url'];
            $visit['referrer'] = $visitor->referrer ?? $visit['referrer'];
            $visit['utm'] = $visitor->utm ?: $visit['utm'];
            $visit += ['visits_count' => $visitor->visits_count, 'pages_in_visit' => $visitor->pages_in_visit, 'current_url' => $visitor->current_url, 'current_title' => $visitor->current_title, 'online' => VisitorView::online($visitor), 'first_seen_at' => $visitor->first_seen_at->toISOString(),
                'geo' => ['country_code' => $visitor->country_code, 'country' => $visitor->country, 'region' => $visitor->region, 'city' => $visitor->city], 'ip' => $user->hasPermission('chat.manage') ? $visitor->ip : null];
            if (! array_filter($visit['geo'])) {
                $visit['geo'] = ['country_code' => $session->country_code, 'country' => $session->country, 'region' => $session->region, 'city' => $session->city];
            }
            $visit['ip'] ??= $user->hasPermission('chat.manage') ? $session->ip : null;
        } else {
            $visit += ['geo' => ['country_code' => $session->country_code, 'country' => $session->country, 'region' => $session->region, 'city' => $session->city], 'ip' => $user->hasPermission('chat.manage') ? $session->ip : null];
            $source = TrafficSource::classify($session->landing_url, $session->referrer, $session->utm);
            $visit['source'] = TrafficSource::describe($source['key'], $source['paid'], $source['host'], $session->utm);
        }

        return $visit;
    }
}
