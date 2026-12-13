<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PlaybackState extends Model
{
    protected $table = 'playback_state';

    public $incrementing = false;

    protected $fillable = [
        'id',
        'queue_version',
        'current_item_id',
        'volume',
        'muted',
        'repeat',
        'shuffle',
        'auto_dj',
        'audio_output',
    ];

    protected $casts = [
        'muted' => 'boolean',
        'shuffle' => 'boolean',
        'auto_dj' => 'array',
        'queue_version' => 'integer',
        'volume' => 'integer',
    ];

    public static function singleton(): self
    {
        $row = self::query()->find(1);
        if ($row) {
            return $row;
        }

        return self::query()->create([
            'id' => 1,
            'queue_version' => 1,
            'auto_dj' => ['enabled' => false, 'source' => 'history', 'shuffle' => false],
            'audio_output' => 'kitchen',
        ]);
    }
}
