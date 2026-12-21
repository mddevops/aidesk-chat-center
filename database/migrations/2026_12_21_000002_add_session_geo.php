<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('visitor_sessions', function (Blueprint $table) {
            // Where the visitor writes from, captured when the chat session starts (works without visitor tracking). Cleared by aidesk:prune-visitors.
            $table->string('ip', 45)->nullable();
            $table->char('country_code', 2)->nullable();
            $table->string('country', 100)->nullable();
            $table->string('region', 100)->nullable();
            $table->string('city', 100)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('visitor_sessions', function (Blueprint $table) {
            $table->dropColumn(['ip', 'country_code', 'country', 'region', 'city']);
        });
    }
};
