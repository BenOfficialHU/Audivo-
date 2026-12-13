<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PartySession extends Model
{
    protected $fillable = [
        'code',
        'host_token_hash',
        'name',
        'description',
        'pin_hash',
        'max_guests',
        'max_requests_per_guest',
        'voting_enabled',
        'approval_mode',
        'max_track_duration_sec',
        'allow_duplicates',
        'requests_paused',
        'invite_path',
        'audio_output',
        'closed_at',
    ];

    protected $casts = [
        'voting_enabled' => 'boolean',
        'allow_duplicates' => 'boolean',
        'requests_paused' => 'boolean',
        'closed_at' => 'datetime',
        'max_guests' => 'integer',
        'max_requests_per_guest' => 'integer',
        'max_track_duration_sec' => 'integer',
    ];

    public function guests(): HasMany
    {
        return $this->hasMany(PartyGuest::class);
    }

    public function pending(): HasMany
    {
        return $this->hasMany(PartyPendingRequest::class);
    }

    public function isActive(): bool
    {
        return $this->closed_at === null;
    }

    public function publicState(string $baseUrl): array
    {
        $guests = $this->guests()->where('banned', false)->get();
        $pending = $this->pending()->orderBy('created_at')->get();

        return [
            'code' => $this->code,
            'name' => $this->name,
            'description' => (string) ($this->description ?? ''),
            'guestCount' => $guests->count(),
            'maxGuests' => $this->max_guests,
            'votingEnabled' => $this->voting_enabled,
            'approvalMode' => $this->approval_mode,
            'requestsPaused' => $this->requests_paused,
            'closed' => ! $this->isActive(),
            'pendingCount' => $pending->count(),
            'inviteUrl' => rtrim($baseUrl, '/').$this->invite_path,
            'guests' => $guests->map(fn (PartyGuest $g) => [
                'id' => $g->id,
                'displayName' => $g->display_name,
            ])->values()->all(),
            'pending' => $pending->map(fn (PartyPendingRequest $p) => $p->toPublicArray())->values()->all(),
        ];
    }
}
