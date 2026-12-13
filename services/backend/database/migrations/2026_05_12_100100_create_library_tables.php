<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tracks', function (Blueprint $table) {
            $table->id();
            $table->string('provider', 32)->default('youtube');
            $table->string('provider_track_id', 64);
            $table->string('title');
            $table->string('artist')->nullable();
            $table->string('channel_title')->nullable();
            $table->unsignedInteger('duration_sec')->nullable();
            $table->string('thumbnail_url', 512)->nullable();
            $table->string('source_url', 512)->nullable();
            $table->timestamps();
            $table->unique(['provider', 'provider_track_id']);
            $table->index('title');
        });

        Schema::create('favorites', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('track_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'track_id']);
        });

        Schema::create('playlists', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('cover_path')->nullable();
            $table->boolean('is_public')->default(false);
            $table->timestamps();
            $table->index(['user_id', 'name']);
        });

        Schema::create('playlist_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('playlist_id')->constrained()->cascadeOnDelete();
            $table->foreignId('track_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
            $table->unique(['playlist_id', 'track_id']);
            $table->index(['playlist_id', 'position']);
        });

        Schema::create('play_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('track_id')->constrained()->cascadeOnDelete();
            $table->string('source', 32)->default('player'); // player|party|library|search
            $table->string('requested_by')->nullable();
            $table->string('party_code', 16)->nullable();
            $table->string('status', 32)->default('played'); // played|failed|skipped
            $table->boolean('is_global')->default(false);
            $table->timestamp('played_at');
            $table->timestamps();
            $table->index(['user_id', 'played_at']);
            $table->index(['is_global', 'played_at']);
        });

        Schema::create('search_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('query');
            $table->timestamp('searched_at');
            $table->timestamps();
            $table->index(['user_id', 'searched_at']);
        });

        Schema::create('app_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->text('value')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('search_history');
        Schema::dropIfExists('play_history');
        Schema::dropIfExists('playlist_items');
        Schema::dropIfExists('playlists');
        Schema::dropIfExists('favorites');
        Schema::dropIfExists('tracks');
        Schema::dropIfExists('app_settings');
    }
};
