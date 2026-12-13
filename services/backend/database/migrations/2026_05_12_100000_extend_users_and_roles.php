<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 32)->default('member')->after('email');
            $table->boolean('is_active')->default(true)->after('role');
            $table->string('display_name')->nullable()->after('name');
            $table->string('avatar_path')->nullable()->after('display_name');
            $table->string('locale', 8)->default('hu')->after('avatar_path');
            $table->string('theme', 32)->default('bn-dark')->after('locale');
            $table->timestamp('last_login_at')->nullable()->after('remember_token');
        });

        Schema::create('user_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('session_id')->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->timestamp('last_activity_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_sessions');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'role', 'is_active', 'display_name', 'avatar_path',
                'locale', 'theme', 'last_login_at',
            ]);
        });
    }
};
