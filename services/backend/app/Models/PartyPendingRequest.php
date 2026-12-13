<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class PartyPendingRequest extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'party_session_id',
        'guest_id',
        'guest_name',
        'provider',
        'provider_track_id',
        'title',
        'artist',
        'channel_title',
        'duration_sec',
        'thumbnail_url',
        'votes',
    ];

    protected $casts = [
        'votes' => 'array',
        'duration_sec' => 'integer',
    ];

    protected static function booted(): void
    {
        static::creating(function (self $row) {
            if (! $row->id) {
                $row->id = (string) Str::uuid();
            }
            if ($row->votes === null) {
                $row->votes = [];
            }
        });
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(PartySession::class, 'party_session_id');
    }

    public function guest(): BelongsTo
    {
        return $this->belongsTo(PartyGuest::class, 'guest_id');
    }

    public function toPublicArray(): array
    {
        return [
            'id' => $this->id,
            'guestId' => $this->guest_id,
            'guestName' => $this->guest_name,
            'videoId' => $this->provider_track_id,
            'title' => $this->title,
            'artist' => $this->artist,
            'channelTitle' => $this->channel_title,
            'durationSec' => $this->duration_sec,
            'thumbnailUrl' => $this->thumbnail_url,
            'createdAt' => optional($this->created_at)->toIso8601String(),
            'votes' => $this->votes ?? [],
        ];
    }
}
