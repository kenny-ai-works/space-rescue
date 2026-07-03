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
    const BGM_VOLUME      = 0.28;   // 標準BGM音量（title / boss / clear / gameover）
    const GAME_BGM_VOLUME = 0.38;   // 通常ステージBGMのみ少し大きめ（±35%UP）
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
    };

    // ── Web Audio API（BGM: シームレスループ） ──────────────
    // AudioBufferSourceNode.loop = true はギャップなしでループする。
    // HTML Audio の loop はブラウザ依存で数ms のギャップが入る場合がある。
    let audioCtx      = null;   // AudioContext（初回インタラクションで生成）
    let bgmSource     = null;   // AudioBufferSourceNode
    let bgmGain       = null;   // GainNode
    let currentBgmKey = null;   // 現在再生中のキー
    const bgmBuffers  = {};     // デコード済み AudioBuffer のキャッシュ

    function _getCtx() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        return audioCtx;
    }

    async function _loadBuffer(key) {
        if (bgmBuffers[key]) return bgmBuffers[key];     // キャッシュ済みなら即返す
        const src = BGM_FILES[key];
        if (!src) return null;
        const res = await fetch(src);
        const ab  = await res.arrayBuffer();
        const buf = await _getCtx().decodeAudioData(ab);
        bgmBuffers[key] = buf;
        return buf;
    }

    // ── BGM 再生（非同期・シームレスループ） ────────────────
    async function playBGM(key) {
        if (currentBgmKey === key) return;   // 同じ BGM は再起動しない

        _stopCurrent();          // 旧BGMを即座に停止
        currentBgmKey = key;    // await前に確定（後続呼び出しのキャンセル判定用）

        try {
            const ctx = _getCtx();
            if (ctx.state === 'suspended') await ctx.resume();

            const buf = await _loadBuffer(key);
            if (!buf || currentBgmKey !== key) return;  // 切替済みなら破棄

            // GainNode（音量制御）
            bgmGain = ctx.createGain();
            bgmGain.gain.value = (key === 'game') ? GAME_BGM_VOLUME : BGM_VOLUME;
            bgmGain.connect(ctx.destination);

            // BufferSource（ギャップなしループ）
            bgmSource        = ctx.createBufferSource();
            bgmSource.buffer = buf;
            bgmSource.loop   = true;
            bgmSource.connect(bgmGain);
            bgmSource.start(0);
        } catch (_) {
            currentBgmKey = null;
        }
    }

    function stopBGM() {
        _stopCurrent();
    }

    // ── 内部: 現在のBGMを即座に停止 ────────────────────────
    function _stopCurrent() {
        if (bgmSource) {
            try { bgmSource.stop(0); }   catch (_) {}
            try { bgmSource.disconnect(); } catch (_) {}
            bgmSource = null;
        }
        if (bgmGain) {
            try { bgmGain.disconnect(); } catch (_) {}
            bgmGain = null;
        }
        currentBgmKey = null;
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
