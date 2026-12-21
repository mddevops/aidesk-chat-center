<?php

namespace App\Chat\Actions;

use App\Jobs\PublishChatEvent;
use App\Jobs\SendChannelNotification;
use App\Models\ChatEvent;
use App\Models\Conversation;
use App\Models\ConversationActivity;
use App\Models\Organization;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/** The system closes an accepted dialog nobody has written in for the configured time. Same transaction shape as an operator's transition. */
class CloseIdleConversation
{
    public function handle(Conversation $conversation, int $hours): bool
    {
        return DB::transaction(function () use ($conversation, $hours) {
            Organization::whereKey($conversation->organization_id)->lockForUpdate()->firstOrFail();
            $conversation = Conversation::whereKey($conversation->id)->lockForUpdate()->firstOrFail();
            // The state may have changed since the scheduler read it: a fresh message or a manual close wins.
            if ($conversation->status !== 'open' || ! $conversation->last_message_at || $conversation->last_message_at->gt(now()->subHours($hours))) {
                return false;
            }
            $before = $conversation->only('status', 'assigned_user_id', 'department_id');
            $conversation->status = 'closed';
            $conversation->version++;
            $conversation->save();
            ConversationActivity::create(['conversation_id' => $conversation->id, 'actor_id' => null, 'type' => 'transition', 'changes' => ['before' => $before, 'after' => $conversation->only('status', 'assigned_user_id', 'department_id')], 'reason' => 'нет сообщений более '.$hours.' ч', 'version' => $conversation->version]);
            $event = ChatEvent::create(['event_id' => (string) Str::uuid(), 'event_type' => 'conversation.status_changed', 'conversation_id' => $conversation->id, 'message_id' => null, 'aggregate_version' => $conversation->version, 'available_at' => now()]);
            DB::afterCommit(function () use ($event, $conversation) {
                try {
                    PublishChatEvent::dispatch((int) $conversation->organization_id, $event->id);
                } catch (\Throwable) {
                    Log::warning('chat.outbox.enqueue_failed', ['event_id' => $event->event_id]);
                }
                try {
                    SendChannelNotification::dispatch((int) $conversation->organization_id, $conversation->id, 'log');
                } catch (\Throwable) {
                    Log::warning('chat.notification.enqueue_failed');
                }
            });

            return true;
        }, 3);
    }
}
