<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** A visitor who was not asked for contacts has no phone until an operator saves one from the conversation. */
    public function up(): void
    {
        Schema::table('contacts', fn (Blueprint $table) => $table->string('phone', 20)->nullable()->change());
    }

    public function down(): void
    {
        Schema::table('contacts', fn (Blueprint $table) => $table->string('phone', 20)->nullable(false)->default('')->change());
    }
};
