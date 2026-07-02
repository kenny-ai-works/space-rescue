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
//   BGM_VOLUME / SE_VOLUME の値を変更してください（0.0〜1.0）
//
// ============================================================

const AudioManager = (() => {

    // ── 音量設定 ────────────────────────────────────────────
    const BGM_VOLUME = 0.28;   // BGM 音量（SEより小さめ）
    const SE_VOLUME  = 0.62;   // SE 音量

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
    };

    // ── 内部状態 ─────────────────────────────────────────────
    // currentBgmEl  : 現在再生中の Audio 要素（null = 再生なし）
    // currentBgmKey : 現在再生中の BGM キー（重複起動防止）
    let currentBgmEl  = null;
    let currentBgmKey = null;

    // SE プリロード（new Audio() + load()）
    const seCache = {};
    for (const [key, path] of Object.entries(SE_FILES)) {
        const el = new Audio(path);
        el.preload = 'auto';
        el.load();
        seCache[key] = el;
    }

    // ── BGM 再生 ─────────────────────────────────────────────
    // 常に1曲だけ再生。切替時は旧BGMを即座に停止してから新BGMを開始する。
    function playBGM(key) {
        if (currentBgmKey === key) return;   // 同じ BGM は再起動しない

        // 旧BGMを即座に停止（多重再生防止）
        _stopCurrent();

        const src = BGM_FILES[key];
        if (!src) return;

        const el = new Audio(src);
        el.loop   = true;
        el.volume = BGM_VOLUME;
        el.play().catch(() => { /* autoplay ポリシーによりブロック */ });

        currentBgmEl  = el;
        currentBgmKey = key;
    }

    function stopBGM() {
        _stopCurrent();
    }

    // ── SE 再生（重複再生対応: cloneNode） ──────────────────
    function playSE(key) {
        const src = SE_FILES[key];
        if (!src) return;
        try {
            // cloneNode で同一音の重複再生を許容
            const el = (seCache[key] || new Audio(src)).cloneNode();
            el.volume = SE_VOLUME;
            el.play().catch(() => {});
        } catch (_) {}
    }

    // ── 内部: 現在のBGMを即座に停止 ───────────────────────
    function _stopCurrent() {
        if (currentBgmEl) {
            currentBgmEl.pause();
            currentBgmEl.currentTime = 0;
            currentBgmEl  = null;
            currentBgmKey = null;
        }
    }

    // ── 公開 API ─────────────────────────────────────────────
    return { playBGM, stopBGM, playSE };

})();
