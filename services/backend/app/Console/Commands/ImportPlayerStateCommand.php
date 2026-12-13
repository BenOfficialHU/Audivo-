<?php

namespace App\Console\Commands;

use App\Services\PlaybackQueueService;
use App\Services\PlayerClient;
use Illuminate\Console\Command;

class ImportPlayerStateCommand extends Command
{
    protected $signature = 'bn:import-player-state
        {path? : Path to player-state.json}
        {--push : Push imported snapshot to the player after import}
        {--force : Import even if Laravel queue is not empty}';

    protected $description = 'Import queue/current from Node player-state.json into Laravel (no data loss; refuses overwrite unless --force)';

    public function handle(PlaybackQueueService $queue, PlayerClient $player): int
    {
        $path = $this->argument('path')
            ?: base_path('../../data/player/player-state.json');
        // Common local layouts
        $candidates = array_filter([
            $this->argument('path'),
            base_path('../player/data/player-state.json'),
            dirname(base_path()).'/../data/player/player-state.json',
            getenv('BN_PLAYER_STATE_PATH') ?: null,
        ]);
        $file = null;
        foreach ($candidates as $c) {
            if ($c && is_file($c)) {
                $file = $c;
                break;
            }
        }
        if (! $file && $path && is_file($path)) {
            $file = $path;
        }
        if (! $file) {
            $this->error('player-state.json not found. Pass path explicitly.');

            return self::FAILURE;
        }

        $raw = json_decode((string) file_get_contents($file), true);
        if (! is_array($raw)) {
            $this->error('Invalid JSON: '.$file);

            return self::FAILURE;
        }

        $snap = $queue->snapshot();
        $existing = count($snap['queue']) + ($snap['current'] ? 1 : 0);
        if ($existing > 0 && ! $this->option('force')) {
            $this->warn("Laravel queue already has {$existing} item(s). Use --force to replace.");

            return self::FAILURE;
        }

        $current = $raw['current'] ?? null;
        $queueItems = $raw['queue'] ?? [];
        if (! $current && ! empty($raw['currentId']) && is_array($queueItems)) {
            foreach ($queueItems as $i => $q) {
                if (($q['id'] ?? null) === $raw['currentId']) {
                    $current = $q;
                    unset($queueItems[$i]);
                    $queueItems = array_values($queueItems);
                    break;
                }
            }
        }

        $queue->replaceFromImport(
            is_array($current) ? $current : [],
            is_array($queueItems) ? $queueItems : [],
            [
                'volume' => $raw['volume'] ?? 40,
                'muted' => $raw['muted'] ?? false,
                'repeat' => $raw['repeat'] ?? 'off',
                'shuffle' => $raw['shuffle'] ?? false,
                'autoDj' => $raw['autoDj'] ?? null,
                'queueVersion' => $raw['queueVersion'] ?? null,
            ]
        );

        // Backup file so we do not lose the original
        $bak = $file.'.imported-'.date('Ymd-His').'.bak';
        @copy($file, $bak);
        $this->info('Imported from '.$file);
        $this->info('Backup: '.$bak);

        if ($this->option('push')) {
            $res = $queue->pushToPlayer(true);
            $this->info('Pushed to player: '.(isset($res['error']) ? 'WARN '.$res['error'] : 'ok'));
        }

        $after = $queue->snapshot();
        $this->line('Current: '.($after['current']['title'] ?? '—'));
        $this->line('Queue items: '.count($after['queue']));
        $this->line('queueVersion: '.$after['queueVersion']);

        return self::SUCCESS;
    }
}
