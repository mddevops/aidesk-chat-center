<?php

namespace App\Console\Commands;

use App\Models\Visitor;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class PruneVisitors extends Command
{
    protected $signature = 'aidesk:prune-visitors';

    protected $description = 'Delete anonymous visitor presence records (including IP address) not seen within the retention period';

    public function handle(): int
    {
        $cutoff = now()->subDays((int) config('chat.visitor_retention_days'));
        $total = 0;
        // Maintenance across tenants: the tenant scope is intentionally bypassed and only the retention timestamp decides.
        Visitor::withoutGlobalScope('organization')->where('last_seen_at', '<', $cutoff)->select('id')->chunkById(500, function ($rows) use (&$total) {
            $ids = $rows->pluck('id')->all();
            DB::transaction(function () use ($ids, &$total) {
                DB::table('visitor_sessions')->whereIn('visitor_id', $ids)->update(['visitor_id' => null]);
                $total += DB::table('visitors')->whereIn('id', $ids)->delete();
            });
        });
        // Addresses captured with chat sessions follow the same retention period.
        DB::table('visitor_sessions')->where('created_at', '<', $cutoff)->whereNotNull('ip')->update(['ip' => null]);
        $this->info("Deleted visitors: {$total}");

        return self::SUCCESS;
    }
}
