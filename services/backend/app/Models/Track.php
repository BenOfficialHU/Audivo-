<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Track extends Model
{
    protected $fillable = [
        'provider',
        'provider_track_id',
        'title',
        'artist',
        'channel_title',
        'duration_sec',
        'thumbnail_url',
        'source_url',
    ];

    public static function upsertFromProvider(array $data): self
    {
        return self::query()->updateOrCreate(
            [
                'provider' => $data['provider'] ?? 'youtube',
                'provider_track_id' => $data['provider_track_id'] ?? $data['videoId'] ?? '',
            ],
            [
                'title' => $data['title'] ?? 'Unknown',
                'artist' => $data['artist'] ?? null,
                'channel_title' => $data['channel_title'] ?? $data['channelTitle'] ?? null,
                'duration_sec' => $data['duration_sec'] ?? $data['durationSec'] ?? null,
                'thumbnail_url' => $data['thumbnail_url'] ?? $data['thumbnailUrl'] ?? null,
                'source_url' => $data['source_url'] ?? $data['sourceUrl'] ?? null,
            ]
        );
    }

    public function favorites(): HasMany
    {
        return $this->hasMany(Favorite::class);
    }
}
