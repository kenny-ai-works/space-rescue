'use strict';
// ============================================================
// SPACE RESCUE - Audio Manager  (audio.js)
// ============================================================
//
// 【音声ファイルの差し替え方法】
//   assets/audio/ フォルダ内の WAV ファイルを
//   同名の音声ファイル（WAV / OGG / MP3 など）に置き換えるだけです。
//   このファイル自体を編集する必要はありません。
//
// 【音量調整】
//   BGM_VOLUME / GAME_BGM_VOLUME / SE_VOLUME を変更してください（0.0〜1.0）
//
// ============================================================

const AudioManager = (() => {

    // ── 音量設定 ────────────────────────────────────────────
    const BGM_VOLUME      = 0.28;   // 標準BGM音量（title / boss / gameover）
    const GAME_BGM_VOLUME = 0.38;   // 通常ステージBGMのみ少し大きめ
    const CLEAR_BGM_VOLUME = 0.38;  // GAME CLEAR BGM（ループなし・1回再生）
    const SE_VOLUME       = 0.62;   // SE 音量

    // ── BGM ファイル一覧 ─────────────────────────────────────
    // ファイルを差し替えるときはここのパスのファイルを置き換えてください。
    const BGM_FILES = {
        title:    'assets/audio/bgm_title.wav',
        game:     'assets/audio/bgm_game.wav',
        boss:     'assets/audio/bgm_boss.wav',
        clear:    'assets/audio/bgm_clear.wav',
        gameover: 'assets/audio/bgm_gameover.wav',
    };

    // ── SE ファイル一覧 ──────────────────────────────────────
    const SE_FILES = {
        shoot:            'assets/audio/se_shoot.wav',
        enemyDestroy:     'assets/audio/se_enemy_destroy.wav',
        powerup:          'assets/audio/se_powerup.wav',
        special:          'assets/audio/se_special.wav',
        bossHit:          'assets/audio/se_boss_hit.wav',
        midbossDestroy:   'assets/audio/se_midboss_destroy.wav',
        finalbossDestroy: 'assets/audio/se_finalboss_destroy.wav',
        clear:            'assets/audio/se_clear.wav',
        gameover:         'assets/audio/se_gameover.wav',
        menuEnter:        'assets/audio/se_menu_enter.wav',
        howToPlay:        'assets/audio/se_howtoplay.wav',
        titleReturn:      'assets/audio/se_title_return.wav',
        playerDamage:     'assets/audio/se_player_damage.wav',
    };

    // ── 内部状態 ─────────────────────────────────────────────
    // currentBgmEl  : 現在再生中の Audio 要素（null = 再生なし）
    // currentBgmKey : 現在再生中のキー（重複起動防止）
    let currentBgmEl  = null;
    let currentBgmKey = null;

    // ── BGM 再生（HTML Audio / loop = true） ────────────────
    // fetch() はローカルファイル(file://)で動作しないため Web Audio API は使わず
    // HTML Audio の loop プロパティでループ再生する。
    // 切替時は旧BGMを即座に停止して多重再生を防ぐ。
    function playBGM(key) {
        if (currentBgmKey === key) return;   // 同じ BGM は再起動しない

        _stopCurrent();   // 旧BGMを即座に停止

        const src = BGM_FILES[key];
        if (!src) return;

        const el = new Audio(src);
        el.loop   = (key !== 'clear');   // GAME CLEAR BGMのみ1回再生
        el.volume = key === 'game'  ? GAME_BGM_VOLUME  :
                    key === 'clear' ? CLEAR_BGM_VOLUME :
                    BGM_VOLUME;
        el.play().catch(() => { /* autoplay ポリシーによりブロック */ });

        currentBgmEl  = el;
        currentBgmKey = key;
    }

    function stopBGM() {
        _stopCurrent();
    }

    // ── 内部: 現在のBGMを即座に停止 ────────────────────────
    function _stopCurrent() {
        if (currentBgmEl) {
            currentBgmEl.pause();
            currentBgmEl.currentTime = 0;
            currentBgmEl  = null;
            currentBgmKey = null;
        }
    }

    // ── SE 再生（HTML Audio / cloneNode で重複再生対応） ────
    const seCache = {};
    for (const [key, path] of Object.entries(SE_FILES)) {
        const el = new Audio(path);
        el.preload = 'auto';
        el.load();
        seCache[key] = el;
    }

    function playSE(key) {
        const src = SE_FILES[key];
        if (!src) return;
        try {
            const el = (seCache[key] || new Audio(src)).cloneNode();
            el.volume = SE_VOLUME;
            el.play().catch(() => {});
        } catch (_) {}
    }

    // ── 公開 API ─────────────────────────────────────────────
    return { playBGM, stopBGM, playSE };

})();
