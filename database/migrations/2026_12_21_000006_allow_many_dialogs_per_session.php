<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * One browser session may now start a new dialog after the previous one was closed.
     * Delivery/read markers follow the dialog, because message sequences restart in every conversation.
     */
    public function up(): void
    {
        Schema::table('conversations', function (Blueprint $table) {
            $table->unsignedBigInteger('visitor_last_read_sequence')->default(0);
            $table->unsignedBigInteger('visitor_last_delivered_sequence')->default(0);
            $table->dropUnique(['visitor_session_id']);
            $table->index(['visitor_session_id', 'id']);
        });
        DB::statement('UPDATE conversations SET visitor_last_read_sequence = COALESCE((SELECT last_read_sequence FROM visitor_sessions WHERE visitor_sessions.id = conversations.visitor_session_id), 0), visitor_last_delivered_sequence = COALESCE((SELECT last_delivered_sequence FROM visitor_sessions WHERE visitor_sessions.id = conversations.visitor_session_id), 0)');
    }

    public function down(): void
    {
        Schema::table('conversations', function (Blueprint $table) {
            $table->dropIndex(['visitor_session_id', 'id']);
            $table->unique('visitor_session_id');
            $table->dropColumn(['visitor_last_read_sequence', 'visitor_last_delivered_sequence']);
        });
    }
};
