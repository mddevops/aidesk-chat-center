<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('quick_reply_groups', function (Blueprint $table) {
            $table->dropUnique(['user_id', 'name']);
            $table->boolean('shared')->default(false);
            $table->index(['organization_id', 'shared', 'position']);
        });
        Schema::table('quick_reply_buttons', function (Blueprint $table) {
            $table->boolean('shared')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('quick_reply_buttons', fn (Blueprint $table) => $table->dropColumn('shared'));
        Schema::table('quick_reply_groups', function (Blueprint $table) {
            $table->dropIndex(['organization_id', 'shared', 'position']);
            $table->dropColumn('shared');
            $table->unique(['user_id', 'name']);
        });
    }
};
