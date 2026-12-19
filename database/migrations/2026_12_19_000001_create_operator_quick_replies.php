<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quick_reply_groups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('user_id');
            $table->string('name', 40);
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
            $table->unique(['organization_id', 'id']);
            $table->unique(['user_id', 'name']);
            $table->index(['user_id', 'position']);
            $table->foreign(['organization_id', 'user_id'])->references(['organization_id', 'id'])->on('users')->restrictOnDelete();
        });
        Schema::create('quick_reply_buttons', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('group_id');
            $table->string('title', 60);
            $table->text('body');
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
            $table->index(['group_id', 'position']);
            $table->foreign(['organization_id', 'user_id'])->references(['organization_id', 'id'])->on('users')->restrictOnDelete();
            $table->foreign(['organization_id', 'group_id'])->references(['organization_id', 'id'])->on('quick_reply_groups')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quick_reply_buttons');
        Schema::dropIfExists('quick_reply_groups');
    }
};
