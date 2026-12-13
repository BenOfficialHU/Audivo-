<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Crypt;

class AppSetting extends Model
{
    protected $fillable = ['key', 'value'];

    public static function getValue(string $key, mixed $default = null): mixed
    {
        $row = self::query()->where('key', $key)->first();

        return $row?->value ?? $default;
    }

    public static function setValue(string $key, ?string $value): void
    {
        self::query()->updateOrCreate(['key' => $key], ['value' => $value]);
    }

    public static function setSecret(string $key, ?string $plain): void
    {
        self::setValue($key, $plain === null || $plain === '' ? null : Crypt::encryptString($plain));
    }

    public static function getSecret(string $key): ?string
    {
        $raw = self::getValue($key);
        if (! $raw) {
            return null;
        }
        try {
            return Crypt::decryptString($raw);
        } catch (\Throwable) {
            return null;
        }
    }

    public static function maskedSecret(string $key): ?string
    {
        $plain = self::getSecret($key);
        if (! $plain) {
            return null;
        }
        $len = strlen($plain);
        if ($len <= 8) {
            return str_repeat('•', $len);
        }

        return substr($plain, 0, 4).str_repeat('•', max(4, $len - 8)).substr($plain, -4);
    }
}
