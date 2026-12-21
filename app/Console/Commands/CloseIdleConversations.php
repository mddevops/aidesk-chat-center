<?php

namespace App\Console\Commands;

use App\Chat\Actions\CloseIdleConversation;
use App\Models\Conversation;
use App\Tenancy\TenantContext;
use App\Widgets\WidgetConfiguration;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

class CloseIdleConversations extends Command
{
    protected $signature = 'aidesk:close-idle';

    protected $description = 'Завершить принятые диалоги, в которых давно нет сообщений (по настройке канала)';

    public function handle(CloseIdleConversation $closer): int
    {
        $context = app(TenantContext::class);
        $previous = $context->id();
        $limits = [];
        $closed = 0;
        try {
            Conversation::withoutGlobalScope('organization')->where('status', 'open')->where('last_message_at', '<', now()->subHour())->chunkById(100, function ($rows) use ($context, $closer, &$limits, &$closed) {
                foreach ($rows as $row) {
                    $context->clear();
                    $context->set((int) $row->organization_id);
                    $limit = $limits[$row->channel_id] ??= (int) (WidgetConfiguration::published((int) $row->channel_id)['options']['auto_close_hours'] ?? 0);
                    if ($limit <= 0 || Carbon::parse($row->last_message_at)->gt(now()->subHours($limit))) {
                        continue;
                    }
                    if ($closer->handle($row, $limit)) {
                        $closed++;
                    }
                }
            });
        } finally {
            $context->clear();
            if ($previous !== null) {
                $context->set($previous);
            }
        }
        $this->info('Завершено диалогов: '.$closed);

        return self::SUCCESS;
    }
}
