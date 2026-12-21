<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Personal pin of a dialog: every operator pins for themselves.
        if (! Schema::hasTable('conversation_pins')) {
            Schema::create('conversation_pins', function (Blueprint $table) {
                $table->id();
                $table->foreignId('organization_id')->constrained()->restrictOnDelete();
                $table->unsignedBigInteger('conversation_id');
                $table->unsignedBigInteger('user_id');
                $table->timestamps();
                $table->unique(['conversation_id', 'user_id']);
                $table->index('user_id');
                $table->foreign(['organization_id', 'conversation_id'])->references(['organization_id', 'id'])->on('conversations')->restrictOnDelete();
                $table->foreign(['organization_id', 'user_id'])->references(['organization_id', 'id'])->on('users')->restrictOnDelete();
            });
        }
        // Colleagues invited into a dialog: they see and answer it without taking over the assignment.
        if (! Schema::hasTable('conversation_participants')) {
            Schema::create('conversation_participants', function (Blueprint $table) {
                $table->id();
                $table->foreignId('organization_id')->constrained()->restrictOnDelete();
                $table->unsignedBigInteger('conversation_id');
                $table->unsignedBigInteger('user_id');
                $table->unsignedBigInteger('invited_by')->nullable();
                $table->string('message', 500)->nullable();
                $table->timestamps();
                $table->unique(['conversation_id', 'user_id']);
                $table->index('user_id');
                // The generated names exceed MySQL's 64-character identifier limit.
                $table->foreign(['organization_id', 'conversation_id'], 'conv_participants_conversation_fk')->references(['organization_id', 'id'])->on('conversations')->restrictOnDelete();
                $table->foreign(['organization_id', 'user_id'], 'conv_participants_user_fk')->references(['organization_id', 'id'])->on('users')->restrictOnDelete();
            });
        }
        Schema::table('visitors', function (Blueprint $table) {
            $table->timestamp('blocked_at')->nullable();
            $table->boolean('is_spam')->default(false);
        });
        // A blocked session stays valid for the browser (so it cannot just start a new one) but is refused everywhere.
        Schema::table('visitor_sessions', fn (Blueprint $table) => $table->timestamp('blocked_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('visitor_sessions', fn (Blueprint $table) => $table->dropColumn('blocked_at'));
        Schema::table('visitors', fn (Blueprint $table) => $table->dropColumn(['blocked_at', 'is_spam']));
        Schema::dropIfExists('conversation_participants');
        Schema::dropIfExists('conversation_pins');
    }
};
