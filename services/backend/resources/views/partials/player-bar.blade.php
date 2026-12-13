<div class="bn-player-bar is-idle bg-base-200 border-t border-base-300" id="bn-player-bar" role="region" aria-label="{{ __('Lejátszó') }}">
    <div class="bn-player-inner">
        <div class="bn-player-left">
            <img id="pb-art" class="bn-player-art" alt="" hidden>
            <div class="min-w-0 flex-1">
                <p id="pb-title" class="truncate font-medium text-sm">{{ __('Nincs aktív lejátszás') }}</p>
                <p id="pb-sub" class="truncate text-xs opacity-60">{{ __('Válassz zenét a keresőből') }}</p>
            </div>
            <div class="tooltip tooltip-top" data-tip="{{ __('Kedvenc') }}">
                <button type="button" class="btn btn-ghost btn-xs btn-circle shrink-0" id="pb-fav" aria-label="{{ __('Kedvenc') }}">
                    <i class="fa-solid fa-heart bn-heart-off"></i>
                </button>
            </div>
            <span class="badge badge-ghost badge-sm gap-1 bn-provider-badge shrink-0" id="pb-provider" hidden>
                <i class="fa-brands fa-youtube"></i> YouTube
            </span>
        </div>
        <div class="bn-player-center">
            <div class="flex items-center justify-center gap-2">
                <div class="tooltip tooltip-top" data-tip="{{ __('Véletlen') }}">
                    <button type="button" class="btn btn-ghost btn-sm btn-circle" data-act="shuffle" aria-label="{{ __('Véletlen') }}"><i class="fa-solid fa-shuffle"></i></button>
                </div>
                <div class="tooltip tooltip-top" data-tip="{{ __('Előző') }}">
                    <button type="button" class="btn btn-ghost btn-sm btn-circle" data-act="prev" aria-label="{{ __('Előző') }}"><i class="fa-solid fa-backward-step"></i></button>
                </div>
                <div class="tooltip tooltip-top" data-tip="{{ __('Lejátszás / szünet') }}">
                    <button type="button" class="btn btn-primary btn-sm btn-circle" data-act="playpause" aria-label="{{ __('Lejátszás') }}"><i class="fa-solid fa-play" id="pb-play-icon"></i></button>
                </div>
                <div class="tooltip tooltip-top" data-tip="{{ __('Következő') }}">
                    <button type="button" class="btn btn-ghost btn-sm btn-circle" data-act="next" aria-label="{{ __('Következő') }}"><i class="fa-solid fa-forward-step"></i></button>
                </div>
                <div class="tooltip tooltip-top" data-tip="{{ __('Ismétlés') }}">
                    <button type="button" class="btn btn-ghost btn-sm btn-circle" data-act="repeat" aria-label="{{ __('Ismétlés') }}"><i class="fa-solid fa-repeat"></i></button>
                </div>
            </div>
            <div class="bn-player-seek flex items-center gap-2 w-full max-w-xl mx-auto mt-1">
                <span id="pb-time" class="text-xs tabular-nums opacity-70 shrink-0">0:00</span>
                <input id="pb-seek" type="range" min="0" max="0" value="0" class="range range-xs range-primary flex-1 min-w-0" aria-label="{{ __('Pozíció') }}" title="{{ __('Pozíció') }}">
                <span id="pb-dur" class="text-xs tabular-nums opacity-70 shrink-0">0:00</span>
            </div>
        </div>
        <div class="bn-player-right">
            <div class="tooltip tooltip-top" data-tip="{{ __('Várólista') }}">
                <a href="{{ route('queue') }}" class="btn btn-ghost btn-sm btn-circle" aria-label="{{ __('Várólista') }}"><i class="fa-solid fa-list-ul"></i></a>
            </div>
            <span class="hidden xl:inline-flex items-center gap-1 text-xs opacity-60 px-1 max-w-[7rem] truncate" title="Audivo" id="pb-output-label">
                <i class="fa-solid fa-headphones"></i>
                <span class="truncate">Konyha</span>
            </span>
            <div class="tooltip tooltip-top" data-tip="{{ __('Némítás') }}">
                <button type="button" class="btn btn-ghost btn-sm btn-circle" data-act="mute" aria-label="{{ __('Némítás') }}"><i class="fa-solid fa-volume-high" id="pb-vol-icon"></i></button>
            </div>
            <input id="pb-vol" type="range" min="0" max="100" value="80" class="range range-xs range-primary w-20 max-w-[5.5rem] hidden md:block" aria-label="{{ __('Hangerő') }}" title="{{ __('Hangerő') }}">
            <div class="tooltip tooltip-top tooltip-left" data-tip="{{ __('Most szól') }}">
                <a href="{{ route('now-playing') }}" class="btn btn-ghost btn-sm btn-circle" aria-label="{{ __('Most szól') }}"><i class="fa-solid fa-up-right-and-down-left-from-center"></i></a>
            </div>
        </div>
    </div>
</div>
