<?php

namespace App\Jobs;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\Widget;
use App\Models\WidgetVersion;
use App\Tenancy\TenantContext;
use App\Widgets\Presence;
use App\Widgets\WidgetConfiguration;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Mail;

/** Email notifications configured in channel settings: offline messages, low operator presence and dialog logs. */
class SendChannelNotification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 30;

    public function __construct(public int $organizationId, public int $conversationId, public string $kind) {}

    public function backoff(): array
    {
        return [30, 120];
    }

    public function handle(): void
    {
        $context = app(TenantContext::class);
        $previous = $context->id();
        $context->clear();
        $context->set($this->organizationId);
        try {
            $conversation = Conversation::with('contact')->find($this->conversationId);
            $widget = $conversation ? Widget::where('channel_id', $conversation->channel_id)->whereNotNull('published_version')->first() : null;
            $version = $widget ? WidgetVersion::where('widget_id', $widget->id)->where('version', $widget->published_version)->first() : null;
            if (! $conversation || ! $version) {
                return;
            }
            $config = WidgetConfiguration::normalize($version->configuration);
            $notifications = $config['notifications'];
            $messages = Message::where('conversation_id', $conversation->id)->where('kind', 'message')->orderBy('sequence')->limit(500)->get();
            $zone = $notifications['timezone'];
            $header = 'Клиент: '.$conversation->contact->name.($conversation->contact->phone ? "\nТелефон: ".$conversation->contact->phone : '').($conversation->contact->email ? "\nE-mail: ".$conversation->contact->email : '');
            if ($this->kind === 'new') {
                $online = Presence::onlineCount($this->organizationId, $config['operators']['user_ids']);
                if ($online === 0 && $notifications['offline_emails']) {
                    $text = $header."\n\n".($messages->first()?->body ?? '');
                    $this->send($notifications['offline_emails'], 'Новое офлайн-сообщение: '.$config['name'], $text, $notifications['offline_plain']);
                } elseif ($notifications['min_online'] > 0 && $online < $notifications['min_online'] && $notifications['log_emails']) {
                    $this->send($notifications['log_emails'], 'Мало операторов в сети: '.$config['name'], "Новое обращение, операторов в сети: {$online}.\n\n".$header, true);
                }
            } elseif ($this->kind === 'log' && $notifications['send_logs'] && $notifications['log_emails'] && $conversation->status === 'closed') {
                $lines = $messages->map(fn ($message) => '['.$message->created_at->timezone($zone)->format('d.m.Y H:i').'] '.($message->sender_type === 'visitor' ? $conversation->contact->name : 'Оператор').': '.$message->body)->implode("\n");
                $this->send($notifications['log_emails'], 'Журнал диалога: '.$config['name'], $header."\n\n".$lines, true);
            }
        } finally {
            $context->clear();
            if ($previous !== null) {
                $context->set($previous);
            }
        }
    }

    private function send(array $recipients, string $subject, string $text, bool $plain): void
    {
        $callback = fn ($mail) => $mail->to($recipients)->subject($subject);
        if ($plain) {
            Mail::raw($text, $callback);
        } else {
            Mail::html('<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5;white-space:pre-wrap">'.e($text).'</div>', $callback);
        }
    }
}
