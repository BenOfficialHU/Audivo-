<?php

namespace App\Services;

use App\Models\AppSetting;
use App\Models\PartyGuest;
use App\Models\PartyPendingRequest;
use App\Models\PartySession;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class PartyService
{
    public function __construct(
        private readonly PlaybackQueueService $queue,
        private readonly PlayerClient $player
    ) {}

    public function active(?string $audioOutput = 'kitchen'): ?PartySession
    {
        return PartySession::query()
            ->whereNull('closed_at')
            ->where('audio_output', $audioOutput ?: 'kitchen')
            ->latest('id')
            ->first();
    }

    public function publicState(?PartySession $session = null): ?array
    {
        $session ??= $this->active();
        if (! $session) {
            return null;
        }

        return $session->publicState($this->inviteBaseUrl());
    }

    public function create(array $settings): array
    {
        $max = (int) AppSetting::getValue('party_max_concurrent', '1');
        if ($max <= 0) {
            throw new \RuntimeException('party_disabled');
        }
        $activeCount = PartySession::query()->whereNull('closed_at')->count();
        if ($activeCount >= $max) {
            throw new \RuntimeException('party_limit_reached');
        }
        if ($this->active()) {
            throw new \RuntimeException('party_already_active');
        }

        $code = $this->makeCode();
        $hostToken = bin2hex(random_bytes(24));
        $pin = isset($settings['pin']) && $settings['pin'] !== '' && $settings['pin'] !== null
            ? (string) $settings['pin']
            : null;

        $session = PartySession::query()->create([
            'code' => $code,
            'host_token_hash' => hash('sha256', $hostToken),
            'name' => trim((string) ($settings['name'] ?? 'Party')) ?: 'Party',
            'description' => trim((string) ($settings['description'] ?? '')),
            'pin_hash' => $pin ? Hash::make($pin) : null,
            'max_guests' => max(1, min(200, (int) ($settings['maxGuests'] ?? 40))),
            'max_requests_per_guest' => max(1, min(50, (int) ($settings['maxRequestsPerGuest'] ?? 5))),
            'voting_enabled' => (bool) ($settings['votingEnabled'] ?? false),
            'approval_mode' => ($settings['approvalMode'] ?? 'auto') === 'manual' ? 'manual' : 'auto',
            'max_track_duration_sec' => isset($settings['maxTrackDurationSec']) ? (int) $settings['maxTrackDurationSec'] : null,
            'allow_duplicates' => ($settings['allowDuplicates'] ?? true) !== false,
            'requests_paused' => false,
            'invite_path' => '/party/'.$code,
            'audio_output' => 'kitchen',
            'closed_at' => null,
        ]);

        $this->notifyPlayerParty();

        return [
            'party' => $session->publicState($this->inviteBaseUrl()),
            'hostToken' => $hostToken,
            'code' => $code,
        ];
    }

    public function updateSettings(PartySession $session, array $patch): PartySession
    {
        $map = [
            'name' => 'name',
            'description' => 'description',
            'maxGuests' => 'max_guests',
            'maxRequestsPerGuest' => 'max_requests_per_guest',
            'votingEnabled' => 'voting_enabled',
            'approvalMode' => 'approval_mode',
            'maxTrackDurationSec' => 'max_track_duration_sec',
            'allowDuplicates' => 'allow_duplicates',
            'requestsPaused' => 'requests_paused',
        ];
        foreach ($map as $from => $to) {
            if (array_key_exists($from, $patch)) {
                $session->{$to} = $patch[$from];
            }
        }
        if (array_key_exists('pin', $patch)) {
            $pin = $patch['pin'];
            $session->pin_hash = ($pin === null || $pin === '') ? null : Hash::make((string) $pin);
        }
        $session->save();
        $this->notifyPlayerParty();

        return $session;
    }

    public function close(PartySession $session): void
    {
        DB::transaction(function () use ($session) {
            $session->closed_at = now();
            $session->save();
            // Revoke guest sessions: expire tokens + ban so old Bearer cannot rejoin
            PartyGuest::query()
                ->where('party_session_id', $session->id)
                ->update([
                    'token_expires_at' => now()->subMinute(),
                    'banned' => true,
                    'token_hash' => hash('sha256', 'revoked-'.Str::uuid()),
                ]);
            PartyPendingRequest::query()->where('party_session_id', $session->id)->delete();
        });
        $this->notifyPlayerParty();
    }

    public function join(string $code, string $displayName, ?string $pin = null): array
    {
        $session = PartySession::query()->where('code', strtoupper(trim($code)))->whereNull('closed_at')->first();
        if (! $session) {
            throw new \RuntimeException('party_not_found');
        }
        if ($session->pin_hash && ! Hash::check((string) $pin, $session->pin_hash)) {
            throw new \RuntimeException('invalid_pin');
        }
        $count = $session->guests()->where('banned', false)->count();
        if ($count >= $session->max_guests) {
            throw new \RuntimeException('party_full');
        }

        $token = bin2hex(random_bytes(24));
        $guest = PartyGuest::query()->create([
            'id' => (string) Str::uuid(),
            'party_session_id' => $session->id,
            'display_name' => trim($displayName) ?: 'Vendég',
            'token_hash' => hash('sha256', $token),
            'token_expires_at' => now()->addHours(12),
            'request_count' => 0,
            'banned' => false,
            'joined_at' => now(),
        ]);

        $this->notifyPlayerParty();

        return [
            'guestToken' => $token,
            'guest' => ['id' => $guest->id, 'displayName' => $guest->display_name],
            'party' => $session->fresh(['guests', 'pending'])->publicState($this->inviteBaseUrl()),
        ];
    }

    public function resolveToken(?string $token): ?array
    {
        if (! $token) {
            return null;
        }
        $hash = hash('sha256', $token);
        $active = $this->active();
        if (! $active) {
            return null;
        }
        if (hash_equals($active->host_token_hash, $hash)) {
            return ['role' => 'host', 'session' => $active, 'guest' => null];
        }
        $guest = PartyGuest::query()
            ->where('party_session_id', $active->id)
            ->where('token_hash', $hash)
            ->where('banned', false)
            ->where('token_expires_at', '>', now())
            ->first();
        if ($guest) {
            return ['role' => 'guest', 'session' => $active, 'guest' => $guest];
        }

        return null;
    }

    public function permissions(?array $auth, bool $partyActive): array
    {
        if (! $partyActive) {
            return [
                'canPlayNow' => true,
                'canAddToQueue' => true,
                'canPlayNext' => true,
                'canControlPlayback' => true,
                'canControlVolume' => true,
                'canSkip' => true,
                'canRemoveOthers' => true,
                'canManageParty' => ($auth['role'] ?? null) === 'host',
                'role' => $auth['role'] ?? 'member',
                'partyLocksPlayNow' => false,
            ];
        }
        if (($auth['role'] ?? null) === 'host') {
            return [
                'canPlayNow' => true,
                'canAddToQueue' => true,
                'canPlayNext' => true,
                'canControlPlayback' => true,
                'canControlVolume' => true,
                'canSkip' => true,
                'canRemoveOthers' => true,
                'canManageParty' => true,
                'role' => 'host',
                'partyLocksPlayNow' => false,
            ];
        }

        // Guest or household without host token: queue end only (ADR-015)
        return [
            'canPlayNow' => false,
            'canAddToQueue' => true,
            'canPlayNext' => false,
            'canControlPlayback' => false,
            'canControlVolume' => false,
            'canSkip' => false,
            'canRemoveOthers' => false,
            'canManageParty' => false,
            'role' => $auth['role'] ?? 'member',
            'partyLocksPlayNow' => true,
        ];
    }

    public function requestTrack(PartyGuest $guest, PartySession $session, array $input): array
    {
        if ($session->requests_paused) {
            throw new \RuntimeException('requests_paused');
        }
        if ($guest->request_count >= $session->max_requests_per_guest) {
            throw new \RuntimeException('guest_request_limit');
        }
        $videoId = $input['videoId'] ?? null;
        if (! $videoId) {
            throw new \RuntimeException('videoId_required');
        }
        if ($session->max_track_duration_sec && isset($input['durationSec'])
            && (int) $input['durationSec'] > $session->max_track_duration_sec) {
            throw new \RuntimeException('track_too_long');
        }
        if (! $session->allow_duplicates) {
            $snap = $this->queue->snapshot();
            $ids = array_column($snap['queue'], 'videoId');
            if ($snap['current']['videoId'] ?? null) {
                $ids[] = $snap['current']['videoId'];
            }
            if (in_array($videoId, $ids, true)) {
                throw new \RuntimeException('duplicate_track');
            }
        }

        $guest->request_count = $guest->request_count + 1;
        $guest->save();

        $payload = [
            'videoId' => $videoId,
            'title' => $input['title'] ?? null,
            'artist' => $input['artist'] ?? null,
            'channelTitle' => $input['channelTitle'] ?? null,
            'durationSec' => $input['durationSec'] ?? null,
            'thumbnailUrl' => $input['thumbnailUrl'] ?? null,
            'provider' => 'youtube',
            'placement' => 'end',
            'addedBy' => 'party:'.$guest->display_name,
        ];

        if ($session->approval_mode === 'manual') {
            $pending = PartyPendingRequest::query()->create([
                'id' => (string) Str::uuid(),
                'party_session_id' => $session->id,
                'guest_id' => $guest->id,
                'guest_name' => $guest->display_name,
                'provider' => 'youtube',
                'provider_track_id' => $videoId,
                'title' => (string) ($input['title'] ?? $videoId),
                'artist' => $input['artist'] ?? null,
                'channel_title' => $input['channelTitle'] ?? null,
                'duration_sec' => $input['durationSec'] ?? null,
                'thumbnail_url' => $input['thumbnailUrl'] ?? null,
                'votes' => [],
            ]);
            $this->notifyPlayerParty();

            return ['pending' => true, 'request' => $pending->toPublicArray(), 'party' => $this->publicState($session)];
        }

        $res = $this->queue->add($payload, 'guest', true);
        $this->notifyPlayerParty();

        return ['pending' => false, 'queued' => true, 'state' => $res['state'] ?? null, 'party' => $this->publicState($session)];
    }

    public function approvePending(PartySession $session, string $pendingId): array
    {
        $pending = PartyPendingRequest::query()
            ->where('party_session_id', $session->id)
            ->where('id', $pendingId)
            ->first();
        if (! $pending) {
            throw new \RuntimeException('pending_not_found');
        }
        $res = $this->queue->add([
            'videoId' => $pending->provider_track_id,
            'title' => $pending->title,
            'artist' => $pending->artist,
            'channelTitle' => $pending->channel_title,
            'durationSec' => $pending->duration_sec,
            'thumbnailUrl' => $pending->thumbnail_url,
            'placement' => 'end',
            'addedBy' => 'party:'.$pending->guest_name,
        ], 'host', true);
        $pending->delete();
        $this->notifyPlayerParty();

        return ['ok' => true, 'state' => $res['state'] ?? null, 'party' => $this->publicState($session)];
    }

    public function rejectPending(PartySession $session, string $pendingId): array
    {
        PartyPendingRequest::query()
            ->where('party_session_id', $session->id)
            ->where('id', $pendingId)
            ->delete();
        $this->notifyPlayerParty();

        return ['ok' => true, 'party' => $this->publicState($session)];
    }

    public function vote(PartyGuest $guest, PartySession $session, string $pendingId): array
    {
        if (! $session->voting_enabled) {
            throw new \RuntimeException('voting_disabled');
        }
        $pending = PartyPendingRequest::query()
            ->where('party_session_id', $session->id)
            ->where('id', $pendingId)
            ->first();
        if (! $pending) {
            throw new \RuntimeException('pending_not_found');
        }
        $votes = $pending->votes ?? [];
        if (! in_array($guest->id, $votes, true)) {
            $votes[] = $guest->id;
            $pending->votes = $votes;
            $pending->save();
        }
        $this->notifyPlayerParty();

        return ['ok' => true, 'party' => $this->publicState($session)];
    }

    public function kick(PartySession $session, string $guestId, bool $ban = false): array
    {
        $guest = PartyGuest::query()->where('party_session_id', $session->id)->where('id', $guestId)->first();
        if ($guest) {
            $guest->banned = true;
            $guest->save();
            if (! $ban) {
                // still banned for token invalidation this session
            }
        }
        $this->notifyPlayerParty();

        return ['ok' => true, 'party' => $this->publicState($session)];
    }

    public function setRequestsPaused(PartySession $session, bool $paused): array
    {
        $session->requests_paused = $paused;
        $session->save();
        $this->notifyPlayerParty();

        return ['ok' => true, 'party' => $this->publicState($session)];
    }

    public function notifyPlayerParty(): void
    {
        $this->player->pushPartySync([
            'party' => $this->publicState(),
            'partyActive' => (bool) $this->active(),
        ]);
    }

    private function inviteBaseUrl(): string
    {
        // Guest join page is served by Laravel (SoT); Socket.IO stays on the player.
        return rtrim((string) config('app.url'), '/');
    }

    private function makeCode(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        do {
            $out = '';
            for ($i = 0; $i < 6; $i++) {
                $out .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
        } while (PartySession::query()->where('code', $out)->whereNull('closed_at')->exists());

        return $out;
    }
}
