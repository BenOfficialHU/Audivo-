<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class QueueItem extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'track_id',
        'provider',
        'provider_track_id',
        'title',
        'artist',
        'channel_title',
        'duration_sec',
        'thumbnail_url',
        'source_url',
        'added_by',
        'added_at',
        'bucket',
        'position',
    ];

    protected $casts = [
        'added_at' => 'datetime',
        'duration_sec' => 'integer',
        'position' => 'integer',
    ];

    protected static function booted(): void
    {
        static::creating(function (self $item) {
            if (! $item->id) {
                $item->id = (string) Str::uuid();
            }
        });
    }

    public function track(): BelongsTo
    {
        return $this->belongsTo(Track::class);
    }

    /** Shape matching player QueueItem / Socket state. */
    public function toPlayerArray(): array
    {
        return [
            'id' => $this->id,
            'provider' => $this->provider,
            'videoId' => $this->provider_track_id,
            'title' => $this->title,
            'artist' => $this->artist,
            'channelTitle' => $this->channel_title,
            'durationSec' => $this->duration_sec,
            'thumbnailUrl' => $this->thumbnail_url,
            'addedAt' => optional($this->added_at)->toIso8601String(),
            'sourceUrl' => $this->source_url,
            'addedBy' => $this->added_by,
        ];
    }
}
