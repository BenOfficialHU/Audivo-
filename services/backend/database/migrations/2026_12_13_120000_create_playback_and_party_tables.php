<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('playback_state', function (Blueprint $table) {
            $table->unsignedTinyInteger('id')->primary(); // singleton row id=1
            $table->unsignedBigInteger('queue_version')->default(1);
            $table->uuid('current_item_id')->nullable();
            $table->unsignedTinyInteger('volume')->default(40);
            $table->boolean('muted')->default(false);
            $table->string('repeat', 8)->default('off'); // off|one|all
            $table->boolean('shuffle')->default(false);
            $table->json('auto_dj')->nullable();
            $table->string('audio_output', 64)->default('kitchen');
            $table->timestamps();
        });

        Schema::create('queue_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('track_id')->nullable()->constrained('tracks')->nullOnDelete();
            $table->string('provider', 32)->default('youtube');
            $table->string('provider_track_id', 64);
            $table->string('title');
            $table->string('artist')->nullable();
            $table->string('channel_title')->nullable();
            $table->unsignedInteger('duration_sec')->nullable();
            $table->string('thumbnail_url', 512)->nullable();
            $table->string('source_url', 512)->nullable();
            $table->string('added_by')->nullable();
            $table->timestamp('added_at');
            /** queued = upcoming; current tracked via playback_state.current_item_id */
            $table->string('bucket', 16)->default('queued'); // queued|current
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
            $table->index(['bucket', 'position']);
            $table->index('provider_track_id');
        });

        Schema::create('party_sessions', function (Blueprint $table) {
            $table->id();
            $table->string('code', 16)->unique();
            $table->string('host_token_hash', 128);
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('pin_hash', 128)->nullable();
            $table->unsignedSmallInteger('max_guests')->default(40);
            $table->unsignedSmallInteger('max_requests_per_guest')->default(5);
            $table->boolean('voting_enabled')->default(false);
            $table->string('approval_mode', 16)->default('auto'); // auto|manual
            $table->unsignedInteger('max_track_duration_sec')->nullable();
            $table->boolean('allow_duplicates')->default(true);
            $table->boolean('requests_paused')->default(false);
            $table->string('invite_path', 64);
            $table->string('audio_output', 64)->default('kitchen');
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();
            $table->index(['closed_at', 'audio_output']);
        });

        Schema::create('party_guests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('party_session_id')->constrained('party_sessions')->cascadeOnDelete();
            $table->string('display_name');
            $table->string('token_hash', 128);
            $table->timestamp('token_expires_at');
            $table->unsignedInteger('request_count')->default(0);
            $table->boolean('banned')->default(false);
            $table->timestamp('joined_at');
            $table->timestamps();
            $table->index(['party_session_id', 'banned']);
        });

        Schema::create('party_pending_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('party_session_id')->constrained('party_sessions')->cascadeOnDelete();
            $table->uuid('guest_id');
            $table->string('guest_name');
            $table->string('provider', 32)->default('youtube');
            $table->string('provider_track_id', 64);
            $table->string('title');
            $table->string('artist')->nullable();
            $table->string('channel_title')->nullable();
            $table->unsignedInteger('duration_sec')->nullable();
            $table->string('thumbnail_url', 512)->nullable();
            $table->json('votes')->nullable(); // guest id list
            $table->timestamps();
            $table->foreign('guest_id')->references('id')->on('party_guests')->cascadeOnDelete();
        });

        DB::table('playback_state')->insert([
            'id' => 1,
            'queue_version' => 1,
            'current_item_id' => null,
            'volume' => 40,
            'muted' => false,
            'repeat' => 'off',
            'shuffle' => false,
            'auto_dj' => json_encode(['enabled' => false, 'source' => 'history', 'shuffle' => false]),
            'audio_output' => 'kitchen',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('party_pending_requests');
        Schema::dropIfExists('party_guests');
        Schema::dropIfExists('party_sessions');
        Schema::dropIfExists('queue_items');
        Schema::dropIfExists('playback_state');
    }
};
