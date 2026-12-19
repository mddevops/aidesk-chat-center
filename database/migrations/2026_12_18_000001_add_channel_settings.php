<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contacts', function (Blueprint $table) {
            $table->string('email', 254)->nullable();
        });
        Schema::table('visitor_sessions', function (Blueprint $table) {
            $table->timestamp('marketing_consent_at')->nullable();
        });
        Schema::create('conversation_ratings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('conversation_id')->unique();
            $table->unsignedTinyInteger('scale');
            $table->unsignedTinyInteger('score');
            $table->string('comment', 1000)->nullable();
            $table->timestamps();
            $table->unique(['organization_id', 'id']);
            $table->foreign(['organization_id', 'conversation_id'])->references(['organization_id', 'id'])->on('conversations')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('conversation_ratings');
        Schema::table('visitor_sessions', fn (Blueprint $table) => $table->dropColumn('marketing_consent_at'));
        Schema::table('contacts', fn (Blueprint $table) => $table->dropColumn('email'));
    }
};
