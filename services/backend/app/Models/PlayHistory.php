<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PlayHistory extends Model
{
    protected $table = 'play_history';

    protected $fillable = [
        'user_id', 'track_id', 'source', 'requested_by', 'party_code',
        'status', 'is_global', 'played_at',
    ];

    protected function casts(): array
    {
        return [
            'played_at' => 'datetime',
            'is_global' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function track(): BelongsTo
    {
        return $this->belongsTo(Track::class);
    }
}
