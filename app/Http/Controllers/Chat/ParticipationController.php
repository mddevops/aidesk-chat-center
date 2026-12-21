<?php

namespace App\Http\Controllers\Chat;

use App\Chat\ChatException;
use App\Chat\ConversationPayload;
use App\Http\Controllers\Controller;
use App\Jobs\PublishChatEvent;
use App\Models\ChatEvent;
use App\Models\Conversation;
use App\Models\ConversationActivity;
use App\Models\ConversationParticipant;
use App\Models\ConversationPin;
use App\Models\OperatorState;
use App\Models\Organization;
use App\Models\User;
use App\Models\Visitor;
use App\Models\VisitorSession;
use App\Tenancy\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Pin, invite, leave and blacklist: commands of one dialog that are not an assignment or a state change. */
class ParticipationController extends Controller
{
    private const RELATIONS = ['contact', 'channel', 'assignedUser', 'department', 'latestMessage', 'rating', 'visitorSession.visitor'];

    /** Colleagues the current operator can invite or transfer to, with the photo and the current presence. */
    public function team(Request $request)
    {
        Gate::authorize('chat.reply');
        $users = User::where('organization_id', app(TenantContext::class)->id())->where('is_active', true)->whereIn('role', ['owner', 'admin', 'supervisor', 'operator'])->orderBy('name')->get();
        $states = OperatorState::whereIn('user_id', $users->pluck('id'))->get()->keyBy('user_id');

        return response()->json(['data' => $users->map(fn (User $user) => [
            'id' => $user->id, 'name' => $user->name, 'title' => $user->role->label(), 'department_id' => $user->department_id, 'role' => $user->role->value,
            'avatar_url' => $user->avatarUrl(),
            'status' => ($state = $states->get($user->id)) && $state->heartbeat_at?->gte(now()->subSeconds(90)) ? $state->status : 'offline',
        ])]);
    }

    public function pin(Request $request, Conversation $conversation)
    {
        Gate::authorize('view', $conversation);
        ConversationPin::firstOrCreate(['conversation_id' => $conversation->id, 'user_id' => $request->user()->id]);

        return $this->respond($request, $conversation);
    }

    public function unpin(Request $request, Conversation $conversation)
    {
        Gate::authorize('view', $conversation);
        ConversationPin::where('conversation_id', $conversation->id)->where('user_id', $request->user()->id)->delete();

        return $this->respond($request, $conversation);
    }

    public function invite(Request $request, Conversation $conversation)
    {
        Gate::authorize('reply', $conversation);
        $data = $request->validate(['user_id' => ['required', 'integer'], 'message' => ['nullable', 'string', 'max:500']]);
        DB::transaction(function () use ($request, $conversation, $data) {
            Organization::whereKey($conversation->organization_id)->lockForUpdate()->firstOrFail();
            $locked = Conversation::whereKey($conversation->id)->lockForUpdate()->firstOrFail();
            $actor = User::where('organization_id', $locked->organization_id)->findOrFail($request->user()->id);
            Gate::forUser($actor)->authorize('reply', $locked);
            if ($locked->status === 'closed') {
                throw new ChatException('conversation_closed', 'Диалог завершён.');
            }
            $target = User::where('organization_id', $locked->organization_id)->where('is_active', true)->lockForUpdate()->find($data['user_id']);
            if (! $target || ! $target->hasPermission('chat.reply')) {
                throw ValidationException::withMessages(['user_id' => 'Сотрудник недоступен.']);
            }
            if ($target->id === $actor->id || (int) $locked->assigned_user_id === $target->id || ConversationParticipant::where('conversation_id', $locked->id)->where('user_id', $target->id)->exists()) {
                throw ValidationException::withMessages(['user_id' => 'Сотрудник уже участвует в диалоге.']);
            }
            ConversationParticipant::create(['conversation_id' => $locked->id, 'user_id' => $target->id, 'invited_by' => $actor->id, 'message' => $data['message'] ?? null]);
            $this->record($locked, $actor, 'invite', ['invited_user_id' => $target->id], $data['message'] ?? null);
        }, 3);

        return $this->respond($request, $conversation);
    }

    /** An invited colleague leaves. The assigned operator returns the dialog to the queue with the usual transition instead. */
    public function leave(Request $request, Conversation $conversation)
    {
        Gate::authorize('view', $conversation);
        DB::transaction(function () use ($request, $conversation) {
            Organization::whereKey($conversation->organization_id)->lockForUpdate()->firstOrFail();
            $locked = Conversation::whereKey($conversation->id)->lockForUpdate()->firstOrFail();
            $actor = User::where('organization_id', $locked->organization_id)->findOrFail($request->user()->id);
            $row = ConversationParticipant::where('conversation_id', $locked->id)->where('user_id', $actor->id)->first();
            if (! $row) {
                throw new ChatException('not_participant', 'Вы не приглашены в этот диалог.');
            }
            $row->delete();
            $this->record($locked, $actor, 'leave', ['left_user_id' => $actor->id], null);
        }, 3);

        return response()->json(['data' => ['left' => true]]);
    }

    /** Blacklist: every session of the browser is refused (also without visitor tracking, through the stored credential) and the dialog is finished. */
    public function spam(Request $request, Conversation $conversation)
    {
        Gate::authorize('reply', $conversation);
        $data = $request->validate(['spam' => ['sometimes', 'boolean']]);
        $spam = (bool) ($data['spam'] ?? false);
        DB::transaction(function () use ($request, $conversation, $spam) {
            Organization::whereKey($conversation->organization_id)->lockForUpdate()->firstOrFail();
            $locked = Conversation::whereKey($conversation->id)->lockForUpdate()->firstOrFail();
            $actor = User::where('organization_id', $locked->organization_id)->findOrFail($request->user()->id);
            Gate::forUser($actor)->authorize('reply', $locked);
            $session = VisitorSession::whereKey($locked->visitor_session_id)->lockForUpdate()->firstOrFail();
            $visitorId = $session->visitor_id;
            if ($visitorId) {
                Visitor::whereKey($visitorId)->update(['blocked_at' => now(), 'is_spam' => $spam]);
                VisitorSession::where('visitor_id', $visitorId)->whereNull('blocked_at')->update(['blocked_at' => now()]);
            }
            $session->blocked_at ??= now();
            $session->save();
            $before = $locked->only('status', 'assigned_user_id', 'department_id');
            if ($locked->status !== 'closed') {
                $locked->status = 'closed';
            }
            $this->record($locked, $actor, 'spam', ['spam' => $spam, 'before' => $before], $spam ? 'Спам' : 'Чёрный список');
        }, 3);

        return $this->respond($request, $conversation);
    }

    /** Version bump, activity and control outbox in the same transaction as the change. */
    private function record(Conversation $conversation, User $actor, string $type, array $extra, ?string $reason): void
    {
        $before = $extra['before'] ?? $conversation->only('status', 'assigned_user_id', 'department_id');
        unset($extra['before']);
        $conversation->version++;
        $conversation->save();
        ConversationActivity::create(['conversation_id' => $conversation->id, 'actor_id' => $actor->id, 'type' => $type, 'changes' => ['before' => $before, 'after' => [...$conversation->only('status', 'assigned_user_id', 'department_id'), ...$extra]], 'reason' => $reason, 'version' => $conversation->version]);
        $event = ChatEvent::create(['event_id' => (string) Str::uuid(), 'event_type' => 'conversation.assigned', 'conversation_id' => $conversation->id, 'message_id' => null, 'aggregate_version' => $conversation->version, 'available_at' => now()]);
        DB::afterCommit(function () use ($event, $conversation) {
            try {
                PublishChatEvent::dispatch((int) $conversation->organization_id, $event->id);
            } catch (\Throwable) {
                Log::warning('chat.outbox.enqueue_failed', ['event_id' => $event->event_id]);
            }
        });
    }

    private function respond(Request $request, Conversation $conversation)
    {
        return response()->json(['data' => ConversationPayload::make($conversation->fresh()->load(self::RELATIONS), $request->user(), true)]);
    }
}
