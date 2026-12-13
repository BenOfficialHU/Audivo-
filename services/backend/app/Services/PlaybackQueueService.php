<?php

namespace App\Services;

use App\Models\PlaybackState;
use App\Models\PlayHistory;
use App\Models\QueueItem;
use App\Models\Track;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class PlaybackQueueService
{
    public function __construct(
        private readonly PlayerClient $player
    ) {}

    public function snapshot(): array
    {
        $state = PlaybackState::singleton();
        $current = null;
        if ($state->current_item_id) {
            $cur = QueueItem::query()->find($state->current_item_id);
            $current = $cur?->toPlayerArray();
        }

        $queue = QueueItem::query()
            ->where('bucket', 'queued')
            ->orderBy('position')
            ->get()
            ->map(fn (QueueItem $i) => $i->toPlayerArray())
            ->values()
            ->all();

        $autoDj = $state->auto_dj ?? ['enabled' => false, 'source' => 'history', 'shuffle' => false];

        return [
            'status' => 'idle',
            'current' => $current,
            'queue' => $queue,
            'history' => [],
            'positionSec' => 0,
            'durationSec' => $current['durationSec'] ?? 0,
            'volume' => $state->volume,
            'muted' => $state->muted,
            'repeat' => $state->repeat,
            'shuffle' => $state->shuffle,
            'autoDj' => $autoDj,
            'queueVersion' => $state->queue_version,
            'queueDurationSec' => array_sum(array_map(fn ($q) => (int) ($q['durationSec'] ?? 0), $queue)),
            'lastError' => null,
            'playerReady' => true,
            'connection' => 'online',
            'updatedAt' => now()->toIso8601String(),
            'sourceOfTruth' => 'laravel',
        ];
    }

    /**
     * @param  array{videoId?:string,url?:string,title?:string,artist?:?string,channelTitle?:?string,durationSec?:?int,thumbnailUrl?:?string,provider?:string,placement?:string,addedBy?:?string}  $input
     */
    public function add(array $input, ?string $actorRole = null, bool $partyActive = false): array
    {
        if (($input['provider'] ?? 'youtube') === 'spotify' || (! empty($input['spotifyTrackId']) && empty($input['videoId']))) {
            return [
                'error' => 'spotify_connect_pending',
                'message' => 'Spotify lejátszás Connect után lesz elérhető.',
                'status' => 501,
            ];
        }

        $videoId = $input['videoId'] ?? null;
        if (! $videoId && ! empty($input['url'])) {
            $videoId = $this->extractYoutubeId((string) $input['url']);
        }
        if (! $videoId) {
            return ['error' => 'invalid_youtube_url_or_id', 'status' => 400];
        }

        $placement = $input['placement'] ?? 'end';
        if ($partyActive && $actorRole !== 'host' && in_array($placement, ['now', 'next'], true)) {
            $placement = 'end';
            $forced = true;
        } else {
            $forced = false;
        }

        $item = null;
        $forcePlay = false;
        DB::transaction(function () use ($input, $videoId, $placement, &$item, &$forcePlay) {
            $state = PlaybackState::query()->where('id', 1)->lockForUpdate()->first()
                ?? PlaybackState::singleton();
            $track = Track::upsertFromProvider([
                'provider' => $input['provider'] ?? 'youtube',
                'provider_track_id' => $videoId,
                'title' => $input['title'] ?? ('YouTube '.$videoId),
                'artist' => $input['artist'] ?? null,
                'channel_title' => $input['channelTitle'] ?? null,
                'duration_sec' => $input['durationSec'] ?? null,
                'thumbnail_url' => $input['thumbnailUrl'] ?? null,
                'source_url' => 'https://www.youtube.com/watch?v='.$videoId,
            ]);

            if ($placement === 'now' && $state->current_item_id) {
                $old = QueueItem::query()->find($state->current_item_id);
                if ($old) {
                    QueueItem::query()->where('bucket', 'queued')->increment('position');
                    $old->bucket = 'queued';
                    $old->position = 0;
                    $old->save();
                }
                $state->current_item_id = null;
            }

            $startNow = $placement === 'now' || ! $state->current_item_id;
            $forcePlay = $startNow;
            $item = QueueItem::query()->create([
                'id' => (string) Str::uuid(),
                'track_id' => $track->id,
                'provider' => $track->provider,
                'provider_track_id' => $videoId,
                'title' => $track->title,
                'artist' => $track->artist,
                'channel_title' => $track->channel_title,
                'duration_sec' => $track->duration_sec,
                'thumbnail_url' => $track->thumbnail_url,
                'source_url' => $track->source_url,
                'added_by' => $input['addedBy'] ?? null,
                'added_at' => now(),
                'bucket' => $startNow ? 'current' : 'queued',
                'position' => 0,
            ]);

            if ($startNow) {
                $state->current_item_id = $item->id;
                $state->queue_version = $state->queue_version + 1;
                $state->save();
            } elseif ($placement === 'next') {
                QueueItem::query()
                    ->where('bucket', 'queued')
                    ->where('id', '!=', $item->id)
                    ->increment('position');
                $item->position = 0;
                $item->save();
                $state->queue_version = $state->queue_version + 1;
                $state->save();
            } else {
                $max = (int) QueueItem::query()->where('bucket', 'queued')->where('id', '!=', $item->id)->max('position');
                $item->position = $max >= 0 ? $max + 1 : 0;
                $item->save();
                $state->queue_version = $state->queue_version + 1;
                $state->save();
            }
        });

        $sync = $this->pushToPlayer($forcePlay);

        return [
            'item' => $item?->toPlayerArray(),
            'state' => $this->mergeLiveState($sync),
            'forcedPlacement' => $forced ? 'end' : null,
            'message' => $forced ? 'Party aktív: a lista végére került.' : null,
        ];
    }

    /** @param  list<array<string,mixed>>  $inputs */
    public function addMany(array $inputs, string $placement = 'end'): array
    {
        $added = [];
        foreach ($inputs as $i => $input) {
            $place = $i === 0 ? $placement : 'end';
            if ($placement === 'now' && $i > 0) {
                $place = 'next';
            }
            $res = $this->add(array_merge($input, ['placement' => $place]));
            if (! empty($res['item'])) {
                $added[] = $res['item'];
            }
        }

        return ['items' => $added, 'state' => $this->mergeLiveState($this->player->state())];
    }

    public function remove(string $id): array
    {
        DB::transaction(function () use ($id) {
            $state = PlaybackState::singleton();
            $item = QueueItem::query()->find($id);
            if (! $item) {
                return;
            }
            if ($state->current_item_id === $id) {
                $state->current_item_id = null;
                $item->delete();
                $next = QueueItem::query()->where('bucket', 'queued')->orderBy('position')->first();
                if ($next) {
                    $this->promoteToCurrent($next->id, $state);
                } else {
                    $state->queue_version = $state->queue_version + 1;
                    $state->save();
                }
            } else {
                $pos = $item->position;
                $item->delete();
                QueueItem::query()
                    ->where('bucket', 'queued')
                    ->where('position', '>', $pos)
                    ->decrement('position');
                $state->queue_version = $state->queue_version + 1;
                $state->save();
            }
        });

        return ['ok' => true, 'state' => $this->mergeLiveState($this->pushToPlayer(false))];
    }

    public function clear(): array
    {
        DB::transaction(function () {
            QueueItem::query()->where('bucket', 'queued')->delete();
            $state = PlaybackState::singleton();
            $state->queue_version = $state->queue_version + 1;
            $state->save();
        });

        return ['ok' => true, 'state' => $this->mergeLiveState($this->pushToPlayer(false))];
    }

    public function reorder(array $orderedIds, int $expectedVersion): array
    {
        $out = ['ok' => false, 'reason' => 'version_mismatch'];
        DB::transaction(function () use ($orderedIds, $expectedVersion, &$out) {
            $state = PlaybackState::singleton();
            if ((int) $state->queue_version !== $expectedVersion) {
                $out = ['ok' => false, 'reason' => 'version_mismatch', 'queueVersion' => $state->queue_version];

                return;
            }
            $items = QueueItem::query()->where('bucket', 'queued')->orderBy('position')->get();
            if (count($orderedIds) !== $items->count()) {
                $out = ['ok' => false, 'reason' => 'invalid_ids'];

                return;
            }
            $byId = $items->keyBy('id');
            foreach ($orderedIds as $id) {
                if (! $byId->has($id)) {
                    $out = ['ok' => false, 'reason' => 'invalid_ids'];

                    return;
                }
            }
            foreach ($orderedIds as $i => $id) {
                QueueItem::query()->where('id', $id)->update(['position' => $i]);
            }
            $state->queue_version = $state->queue_version + 1;
            $state->save();
            $out = ['ok' => true, 'queueVersion' => $state->queue_version];
        });

        if (! empty($out['ok'])) {
            $out['state'] = $this->mergeLiveState($this->pushToPlayer(false));
        } else {
            $out['state'] = $this->mergeLiveState($this->player->state());
        }

        return $out;
    }

    /** Player reports track ended / skipped — advance SoT and push next. */
    public function advance(string $reason = 'ended', ?string $itemId = null): array
    {
        DB::transaction(function () use ($reason, $itemId) {
            $state = PlaybackState::query()->where('id', 1)->lockForUpdate()->first()
                ?? PlaybackState::singleton();
            $currentId = $itemId ?: $state->current_item_id;
            // Idempotent: if caller refers to an already-advanced item, no-op
            if ($itemId && $state->current_item_id && $itemId !== $state->current_item_id) {
                return;
            }
            if ($currentId) {
                $cur = QueueItem::query()->find($currentId);
                if ($cur) {
                    PlayHistory::query()->create([
                        'user_id' => null,
                        'track_id' => $cur->track_id,
                        'source' => str_contains(strtolower((string) $cur->added_by), 'party') ? 'party' : 'player',
                        'requested_by' => $cur->added_by,
                        'party_code' => null,
                        'status' => $reason === 'skipped' ? 'skipped' : ($reason === 'failed' ? 'failed' : 'played'),
                        'is_global' => true,
                        'played_at' => now(),
                    ]);
                    $cur->delete();
                }
            }
            $state->current_item_id = null;
            $next = QueueItem::query()->where('bucket', 'queued')->orderBy('position')->first();
            if ($next) {
                $this->promoteToCurrent($next->id, $state);
            } else {
                $state->queue_version = $state->queue_version + 1;
                $state->save();
            }
        });

        return ['ok' => true, 'state' => $this->mergeLiveState($this->pushToPlayer(true))];
    }

    public function replaceFromImport(array $current, array $queue, array $prefs = []): void
    {
        DB::transaction(function () use ($current, $queue, $prefs) {
            QueueItem::query()->delete();
            $state = PlaybackState::singleton();
            $state->current_item_id = null;
            if (! empty($prefs['volume'])) {
                $state->volume = (int) $prefs['volume'];
            }
            if (isset($prefs['muted'])) {
                $state->muted = (bool) $prefs['muted'];
            }
            if (! empty($prefs['repeat'])) {
                $state->repeat = (string) $prefs['repeat'];
            }
            if (isset($prefs['shuffle'])) {
                $state->shuffle = (bool) $prefs['shuffle'];
            }
            if (isset($prefs['autoDj'])) {
                $state->auto_dj = $prefs['autoDj'];
            }
            if (! empty($prefs['queueVersion'])) {
                $state->queue_version = (int) $prefs['queueVersion'];
            } else {
                $state->queue_version = max(1, (int) $state->queue_version + 1);
            }

            $make = function (array $raw, string $bucket, int $pos) {
                $videoId = $raw['videoId'] ?? $raw['provider_track_id'] ?? null;
                if (! $videoId) {
                    return null;
                }
                $track = Track::upsertFromProvider([
                    'provider' => $raw['provider'] ?? 'youtube',
                    'provider_track_id' => $videoId,
                    'title' => $raw['title'] ?? ('YouTube '.$videoId),
                    'artist' => $raw['artist'] ?? null,
                    'channel_title' => $raw['channelTitle'] ?? $raw['channel_title'] ?? null,
                    'duration_sec' => $raw['durationSec'] ?? $raw['duration_sec'] ?? null,
                    'thumbnail_url' => $raw['thumbnailUrl'] ?? $raw['thumbnail_url'] ?? null,
                    'source_url' => $raw['sourceUrl'] ?? $raw['source_url'] ?? null,
                ]);

                return QueueItem::query()->create([
                    'id' => $raw['id'] ?? (string) Str::uuid(),
                    'track_id' => $track->id,
                    'provider' => $track->provider,
                    'provider_track_id' => $videoId,
                    'title' => $track->title,
                    'artist' => $track->artist,
                    'channel_title' => $track->channel_title,
                    'duration_sec' => $track->duration_sec,
                    'thumbnail_url' => $track->thumbnail_url,
                    'source_url' => $track->source_url,
                    'added_by' => $raw['addedBy'] ?? $raw['added_by'] ?? null,
                    'added_at' => isset($raw['addedAt']) ? $raw['addedAt'] : now(),
                    'bucket' => $bucket,
                    'position' => $pos,
                ]);
            };

            if ($current) {
                $cur = $make($current, 'current', 0);
                if ($cur) {
                    $state->current_item_id = $cur->id;
                }
            }
            foreach (array_values($queue) as $i => $q) {
                $make($q, 'queued', $i);
            }
            $state->save();
        });
    }

    public function pushToPlayer(bool $forcePlay = false): array
    {
        $snap = $this->snapshot();
        $res = $this->player->pushPlaybackSync([
            'queueVersion' => $snap['queueVersion'],
            'current' => $snap['current'],
            'queue' => $snap['queue'],
            'volume' => $snap['volume'],
            'muted' => $snap['muted'],
            'repeat' => $snap['repeat'],
            'shuffle' => $snap['shuffle'],
            'autoDj' => $snap['autoDj'],
            'forcePlay' => $forcePlay,
        ]);
        if (! empty($res['error'])) {
            Log::warning('playback_sync_push_failed', ['error' => $res['error']]);
        }

        return $res['state'] ?? $snap;
    }

    private function promoteToCurrent(string $itemId, PlaybackState $state): void
    {
        $item = QueueItem::query()->find($itemId);
        if (! $item) {
            return;
        }
        QueueItem::query()
            ->where('bucket', 'queued')
            ->where('position', '>', $item->position)
            ->decrement('position');
        $item->bucket = 'current';
        $item->position = 0;
        $item->save();
        $state->current_item_id = $item->id;
        $state->queue_version = $state->queue_version + 1;
        $state->save();
    }

    private function mergeLiveState(array $playerOrSnap): array
    {
        $snap = $this->snapshot();
        // Prefer live playback fields from player when present
        foreach (['status', 'positionSec', 'durationSec', 'playerReady', 'connection', 'lastError'] as $k) {
            if (array_key_exists($k, $playerOrSnap)) {
                $snap[$k] = $playerOrSnap[$k];
            }
        }

        return $snap;
    }

    private function extractYoutubeId(string $url): ?string
    {
        if (preg_match('/^[a-zA-Z0-9_-]{11}$/', $url)) {
            return $url;
        }
        if (preg_match('/(?:v=|youtu\.be\/|shorts\/|embed\/)([a-zA-Z0-9_-]{11})/', $url, $m)) {
            return $m[1];
        }

        return null;
    }
}
