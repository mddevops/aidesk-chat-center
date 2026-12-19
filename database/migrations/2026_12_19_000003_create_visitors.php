<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('visitors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('channel_id');
            $table->uuid('public_id')->unique();
            $table->char('key_hash', 64);
            $table->unsignedBigInteger('contact_id')->nullable();
            $table->timestamp('first_seen_at');
            $table->timestamp('last_seen_at');
            $table->timestamp('visit_started_at');
            $table->unsignedInteger('visits_count')->default(1);
            $table->unsignedInteger('pages_in_visit')->default(1);
            $table->string('current_url', 600)->nullable();
            $table->string('current_title', 200)->nullable();
            $table->string('landing_url', 600)->nullable();
            $table->string('referrer', 600)->nullable();
            $table->json('utm')->nullable();
            $table->string('click_id', 16)->nullable();
            $table->string('source_key', 24)->default('direct');
            $table->boolean('is_paid')->default(false);
            $table->string('source_host', 120)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->string('ip', 45)->nullable();
            $table->char('country_code', 2)->nullable();
            $table->string('country', 100)->nullable();
            $table->string('city', 100)->nullable();
            $table->timestamps();
            $table->unique(['organization_id', 'id']);
            $table->unique(['channel_id', 'key_hash']);
            $table->index(['organization_id', 'last_seen_at']);
            $table->foreign(['organization_id', 'channel_id'])->references(['organization_id', 'id'])->on('channels')->restrictOnDelete();
            $table->foreign(['organization_id', 'contact_id'])->references(['organization_id', 'id'])->on('contacts')->restrictOnDelete();
        });
        Schema::table('visitor_sessions', function (Blueprint $table) {
            $table->unsignedBigInteger('visitor_id')->nullable()->after('contact_id');
            $table->index('visitor_id');
            $table->foreign(['organization_id', 'visitor_id'])->references(['organization_id', 'id'])->on('visitors')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('visitor_sessions', function (Blueprint $table) {
            $table->dropForeign(['organization_id', 'visitor_id']);
            $table->dropIndex(['visitor_id']);
            $table->dropColumn('visitor_id');
        });
        Schema::dropIfExists('visitors');
    }
};
