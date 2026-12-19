<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('visitor_sessions', function (Blueprint $table) {
            // Sanitized visit context shown to operators: address without query/fragment, referrer origin+path, UTM tags only.
            $table->string('landing_url', 600)->nullable();
            $table->string('referrer', 600)->nullable();
            $table->json('utm')->nullable();
            $table->string('user_agent', 255)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('visitor_sessions', function (Blueprint $table) {
            $table->dropColumn(['landing_url', 'referrer', 'utm', 'user_agent']);
        });
    }
};
