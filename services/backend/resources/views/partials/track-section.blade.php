@if(isset($items) && count($items))
@php $partyLocked = !empty($partyActive); @endphp
<section>
    <h2 class="text-lg font-medium mb-3">{{ $title }}</h2>
    <div class="bn-card-grid">
        @foreach($items as $track)
            @continue(!$track)
            @php
                $payloadBase = [
                    'videoId' => $track->provider_track_id,
                    'title' => $track->title,
                    'artist' => $track->artist,
                    'channelTitle' => $track->channel_title,
                    'durationSec' => $track->duration_sec,
                    'thumbnailUrl' => $track->thumbnail_url,
                    'provider' => 'youtube',
                ];
                $playPlacement = $partyLocked ? 'end' : 'now';
            @endphp
            <article class="bn-track-card" data-video-id="{{ $track->provider_track_id }}">
                <img src="{{ $track->thumbnail_url }}" alt="" loading="lazy">
                <p class="title truncate">{{ $track->title }}</p>
                <p class="sub truncate">{{ $track->artist ?: ($track->channel_title ? __('Csatorna').': '.$track->channel_title : 'YouTube') }}</p>
                <div class="flex gap-1 mt-2">
                    <button type="button" class="btn btn-primary btn-xs gap-1 bn-rec-play" title="{{ $partyLocked ? __('Várólistára') : __('Lejátszás') }}" aria-label="{{ __('Lejátszás') }}"
                        data-payload="{{ rawurlencode(json_encode($payloadBase + ['placement' => $playPlacement], JSON_UNESCAPED_UNICODE)) }}">
                        <i class="fa-solid {{ $partyLocked ? 'fa-plus' : 'fa-play' }}"></i>
                    </button>
                    <button type="button" class="btn btn-ghost btn-xs gap-1 bn-rec-queue" title="{{ __('Várólista') }}" aria-label="{{ __('Várólista') }}"
                        data-payload="{{ rawurlencode(json_encode($payloadBase + ['placement' => 'end'], JSON_UNESCAPED_UNICODE)) }}">
                        <i class="fa-solid fa-list-ul"></i>
                    </button>
                </div>
            </article>
        @endforeach
    </div>
</section>
@endif
