<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class PartyGuest extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'party_session_id',
        'display_name',
        'token_hash',
        'token_expires_at',
        'request_count',
        'banned',
        'joined_at',
    ];

    protected $casts = [
        'banned' => 'boolean',
        'request_count' => 'integer',
        'joined_at' => 'datetime',
        'token_expires_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (self $guest) {
            if (! $guest->id) {
                $guest->id = (string) Str::uuid();
            }
        });
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(PartySession::class, 'party_session_id');
    }
}
