// ========================================
// SPACE RESCUE - メインゲームファイル
// ========================================
// 【構成の概要】
//  1. キャンバスの取得・設定
//  2. 星（背景）の生成
//  3. プレイヤーの設定
//  4. ビーム（弾）の管理
//  5. キー入力の管理
//  6. 各オブジェクトの更新・描画関数
//  7. ゲームループ（毎フレーム呼ばれる）
// ========================================


// ============================================================
// 1. キャンバスの取得と設定
// ============================================================
// HTMLの <canvas id="gameCanvas"> を取得
const canvas = document.getElementById('gameCanvas');
// 2D描画コンテキスト（絵を描くための道具箱）
const ctx = canvas.getContext('2d');

// ゲーム画面のサイズ（ピクセル）
canvas.width  = 800;
canvas.height = 600;


// ============================================================
// 2. 星（背景）の生成
// ============================================================
const stars = [];
const STAR_COUNT = 180; // 星の数

for (let i = 0; i < STAR_COUNT; i++) {
    stars.push({
        x:          Math.random() * canvas.width,   // ランダムなX座標
        y:          Math.random() * canvas.height,  // ランダムなY座標
        size:       Math.random() * 1.8 + 0.3,      // 星のサイズ（0.3〜2.1）
        speed:      Math.random() * 0.8 + 0.2,      // 流れる速度（遠い星は遅い）
        brightness: Math.random()                   // 明るさ（チカチカ用）
    });
}


// ============================================================
// 3. プレイヤーの設定
// ============================================================
const player = {
    x:      canvas.width / 2, // 初期位置：横中央
    y:      canvas.height - 100, // 初期位置：下から100px
    width:  44,
    height: 52,
    speed:  5   // 1フレームあたりの移動量（ピクセル）
};

// 連射制限：前回の発射から一定時間たたないと撃てない
let lastShotTime = 0;
const SHOT_INTERVAL = 200; // ミリ秒（200ms = 0.2秒）

// スコア
let score = 0;
const SCORE_PER_KILL = 100; // 敵1体あたりの得点

// ライフ・ゲーム状態
let lives = 3;
let gameOver = false;
let paused = false; // 一時停止フラグ

// 画面状態: 'title' | 'howToPlay' | 'playing'
let gameState = 'title';

// タイトル背景画像（title_bg.png があれば使用、なければcanvasで描画）
// 画像の読み込みは非同期のため、読み込み完了（または失敗）を待ってから
// ゲームループを開始することで、フォールバック描画が一瞬表示されてから
// title_bg.png に切り替わる「チラつき」を防ぐ（起動処理は末尾を参照）。
const titleBgImage = new Image();
let   titleBgLoaded = false;
titleBgImage.onload  = () => { titleBgLoaded = true; startGameLoopOnce(); };
titleBgImage.onerror = () => { startGameLoopOnce(); }; // 読み込み失敗時はフォールバック描画のまま開始
titleBgImage.src = 'title_bg.png';

// クレジット画像（credits.png があれば使用、なければcanvasで描画）
const creditsImage = new Image();
let   creditsLoaded = false;
creditsImage.onload = () => { creditsLoaded = true; };
creditsImage.src = 'credits.png';

// エンディングシーケンス開始時刻
let endingStartTime = 0;
let gameOverTime    = 0;   // GAME OVER演出の開始時刻
// 接触後の無敵時間（連続ダメージ防止）
let invincibleUntil = 0;
const INVINCIBLE_DURATION = 1500; // 1.5秒間無敵

// パワーレベル
let powerLevel = 1;
const MAX_POWER_LEVEL = 4;
const ITEM_DROP_CHANCE = 0.20; // 敵撃破時に20%の確率でアイテムドロップ

// ゲームフェーズ管理
// 'stage'            → Wave 1 雑魚戦（20機撃破で中ボスへ）
// 'midBossWarning'   → 中ボス登場WARNING（約2秒）
// 'midBoss'          → 中ボス戦
// 'stage2'           → Wave 2 雑魚戦（30機撃破で最終ボスへ）
// 'bossWarning'      → 最終ボス登場WARNING（約2秒）
// 'boss'             → 最終ボス戦
let gamePhase = 'stage';

// Wave 1 撃破カウント（20機 → 中ボス）
let killCount = 0;
const BOSS_TRIGGER_KILLS    = 20;

// Wave 2 撃破カウント（30機 → 最終ボス）
let killCount2 = 0;
const WAVE2_TRIGGER_KILLS   = 30;

// WARNING 表示タイマー共通
const BOSS_WARNING_DURATION    = 2000;
let midBossWarningStartTime    = 0;
let bossWarningStartTime       = 0;

// 中ボスオブジェクト
let midBoss = null;
const midBossBullets = [];
const MID_BOSS_HP            = 15;
const MID_BOSS_SHOT_INTERVAL = 2000;

// 最終ボスオブジェクト（null = 未出現）
let boss = null;

// ステージクリアフラグ
let stageClear = false;

// 最終ボス撃破→STAGE CLEAR までの遅延
let bossDefeated     = false;
let bossDefeatedTime = 0;
const STAGE_CLEAR_DELAY = 1800;

// ボーナス表示フラグ（スコア遅延加算用）
let midBossDefeated        = false;   // 中ボス撃破後ボーナス表示中
let midBossDefeatedTime    = 0;
const MID_BOSS_BONUS_DURATION  = 1000; // 中ボスボーナス表示時間(ms)
let midBossBonusAdded      = false;   // 中ボススコア加算済みか
let bossBonusAdded         = false;   // 最終ボススコア加算済みか
const FINAL_BOSS_BONUS_DURATION = 1200; // 最終ボスボーナス表示時間(ms)

// SPECIALボーナス
let midBossSpecialBonusAdded  = false; // 中ボスSPECIAL加算済み
let bossSpecialBonusAdded     = false; // 最終ボスSPECIAL加算済み
let specialBonusText          = '';    // 表示テキスト
let specialBonusTime          = 0;    // 表示開始時刻
const SPECIAL_BONUS_DURATION  = 1400; // 表示時間(ms)

// ── ステージ管理（STAGE 1 → STAGE 2）──
// currentStage: 1 = 従来のStage1 / 2 = 新規Stage2（ネビュラゾーン）
// Stage1最終ボス撃破後、gamePhase='stageTransition' の遷移演出を挟んで
// currentStage=2 / gamePhase='stage' から Stage2 が始まる。
// Stage2最終ボス撃破後は従来どおりエンディングへ。
let currentStage = 1;
const STAGE_TRANSITION_DURATION = 5600; // 遷移演出の全長(ms)
let stageTransitionStart = 0;           // 遷移演出の開始時刻
let warpFactor = 1;                     // ワープ演出用（星・塵の加速倍率）

// Stage2 爆発パレット（紫〜マゼンタ系）
const S2_EXPLOSION_COLORS = ['#ffffff', '#ccaaff', '#aa66ff', '#7744ff', '#ff44cc'];


// ============================================================
// 4. ビーム（弾）の管理
// ============================================================
// ビームはオブジェクトの配列で管理する
// 発射するたびに追加、画面外に出たら削除
const beams = [];

function shootBeam() {
    const now = Date.now();
    if (now - lastShotTime < SHOT_INTERVAL) return; // 連射制限チェック
    lastShotTime = now;
    AudioManager.playSE('shoot');

    const baseY = player.y - player.height / 2 - 5;
    const SPD   = 12;

    if (powerLevel >= 3) {
        // LEVEL 3: 3WAYレーザー（太い・青・貫通）
        // 中央（真上）
        beams.push({ x: player.x, y: baseY, width: 10, height: 26, speed: SPD, vx: 0, vy: -SPD, laser: true });
        // 左斜め（約25度）
        beams.push({ x: player.x, y: baseY, width: 8,  height: 22, speed: SPD, vx: -(SPD * 0.42), vy: -(SPD * 0.91), laser: true });
        // 右斜め
        beams.push({ x: player.x, y: baseY, width: 8,  height: 22, speed: SPD, vx:  (SPD * 0.42), vy: -(SPD * 0.91), laser: true });
    } else if (powerLevel >= 2) {
        // LEVEL 2: ツインビーム（左右2本）
        beams.push({ x: player.x - 13, y: baseY, width: 4, height: 18, speed: SPD, vx: 0, vy: -SPD });
        beams.push({ x: player.x + 13, y: baseY, width: 4, height: 18, speed: SPD, vx: 0, vy: -SPD });
    } else {
        // LEVEL 1: シングルビーム
        beams.push({ x: player.x, y: baseY, width: 4, height: 18, speed: SPD, vx: 0, vy: -SPD });
    }
}

// SPECIAL攻撃（LEVEL 4 専用・Xキー）
// 5WAY 超太ビームを発射し、発動後 LEVEL 3 に戻す
function shootSpecial() {
    if (powerLevel < 4) return;  // LEVEL 4 以外は無効
    AudioManager.playSE('special');

    const baseY = player.y - player.height / 2 - 5;
    const SPD   = 13;

    // 5方向: 中央 / ±22° / ±44°
    const angles = [
        { vx: 0,                  vy: -SPD              },  // 中央
        { vx:  SPD * 0.375,       vy: -SPD * 0.927      },  // 右22°
        { vx: -SPD * 0.375,       vy: -SPD * 0.927      },  // 左22°
        { vx:  SPD * 0.695,       vy: -SPD * 0.719      },  // 右44°
        { vx: -SPD * 0.695,       vy: -SPD * 0.719      },  // 左44°
    ];
    angles.forEach(({ vx, vy }) => {
        beams.push({
            x: player.x, y: baseY,
            width: 20, height: 46,
            speed: SPD, vx, vy,
            laser: false, special: true
        });
    });

    // 発動後 LEVEL 3 に降格
    powerLevel = 3;
}


// ============================================================
// 4-B. 敵機の管理
// ============================================================
// 敵もビームと同じく配列で管理する
// 一定間隔でspawnEnemy()が呼ばれ、画面上部に出現する
const enemies = [];

// 出現間隔（ミリ秒）
const ENEMY_SPAWN_INTERVAL = 2000; // 2秒に1機
let lastEnemySpawnTime = 0;

function spawnEnemy() {
    const w = 48;
    const h = 40;

    // ── STAGE 2 の敵 ─────────────────────────────
    // wave1(gamePhase 'stage')  : レイダー（高速サイン波＋狙い撃ちプラズマ）
    // wave2(gamePhase 'stage2') : レイダー60% / ハンター40%（プレイヤーX追尾）
    if (currentStage === 2) {
        const isHunter = gamePhase === 'stage2' && Math.random() < 0.4;
        if (isHunter) {
            enemies.push({
                x: Math.random() * (canvas.width - w) + w / 2,
                y: -h,
                width: w, height: h,
                speed: 1.6,
                s2: true, type: 'hunter',
                shotInterval: 1900,
                lastShotTime: Date.now() + Math.random() * 1200
            });
        } else {
            const waveAmp   = 26 + Math.random() * 22;
            const waveFreq  = 0.001 + Math.random() * 0.001;
            const wavePhase = Math.random() * Math.PI * 2;
            const baseX = w / 2 + waveAmp + Math.random() * (canvas.width - w - waveAmp * 2);
            enemies.push({
                x: baseX, y: -h,
                baseX, waveAmp, waveFreq, wavePhase,
                width: w, height: h,
                speed: gamePhase === 'stage2' ? 1.9 : 1.7,
                s2: true, type: 'raider',
                shotInterval: 2000,
                lastShotTime: Date.now() + Math.random() * 1500
            });
        }
        return;
    }

    if (gamePhase === 'stage2') {
        // Wave 2：左右にサイン波で揺れる
        const waveAmp  = 20 + Math.random() * 18;          // 振幅 20〜38px
        const waveFreq = 0.0008 + Math.random() * 0.0008;  // 周期 約3〜8秒
        const wavePhase = Math.random() * Math.PI * 2;      // ランダム初期位相
        // baseX は振幅分を除いた範囲でランダム → 画面外に出ない
        const baseX = w / 2 + waveAmp + Math.random() * (canvas.width - w - waveAmp * 2);
        enemies.push({
            x: baseX, y: -h,
            baseX, waveAmp, waveFreq, wavePhase,
            width: w, height: h,
            speed: 1.4,                               // 前半より少し速い
            lastShotTime: Date.now() + Math.random() * 1500
        });
    } else {
        // Wave 1：従来通り一直線に降下
        enemies.push({
            x:            Math.random() * (canvas.width - w) + w / 2,
            y:            -h,
            width:        w,
            height:       h,
            speed:        1.2,
            lastShotTime: Date.now() + Math.random() * 1500
        });
    }
}


// 敵弾の配列・発射間隔
const enemyBullets = [];
const ENEMY_SHOT_INTERVAL = 2200; // 1機あたり2.2秒に1発


// ============================================================
// 5. キー入力の管理
// ============================================================
// キーが押されている間 keys[キー名] = true になる
const keys = {};

document.addEventListener('keydown', (e) => {
    keys[e.key] = true;

    // スペースキーでビーム発射
    if (e.key === ' ') {
        e.preventDefault(); // ページスクロールを防ぐ
        shootBeam();
    }

    // Xキー：SPECIAL攻撃（LEVEL 4・プレイ中のみ）
    if ((e.key === 'x' || e.key === 'X') && gameState === 'playing' && !gameOver && !stageClear && !paused) {
        shootSpecial();
    }

    // 矢印キーのスクロールも防ぐ
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
    }

    // ── タイトル画面 ──────────────────────────────
    if (gameState === 'title') {
        AudioManager.playBGM('title');   // 初回インタラクションでタイトルBGM開始
        if (e.key === 'Enter')              { AudioManager.playSE('menuEnter'); startGame(); }
        if (e.key === 'h' || e.key === 'H') { AudioManager.playSE('howToPlay'); gameState = 'howToPlay'; }
        return;
    }

    // ── HOW TO PLAY 画面 ──────────────────────────
    if (gameState === 'howToPlay') {
        if (e.key === 'Escape') {
            AudioManager.playSE('titleReturn');
            AudioManager.playBGM('title');
            gameState = 'title';
        }
        return;
    }

    // ── プレイ中 ──────────────────────────────────
    // ENTER: GAME OVER / STAGE CLEAR → タイトルへ戻る
    if (e.key === 'Enter' && (gameOver || stageClear)) {
        AudioManager.playSE('titleReturn');
        AudioManager.playBGM('title');
        gameState = 'title';
        return;
    }

    // Rキーでリスタート（GAME OVER または STAGE CLEAR 中のみ）
    if ((e.key === 'r' || e.key === 'R') && (gameOver || stageClear)) {
        startGame();
    }

    // Pキーで一時停止・再開（プレイ中のみ有効）
    if ((e.key === 'p' || e.key === 'P') && !gameOver && !stageClear) {
        paused = !paused;
    }

    // ESCキー：ポーズ中にタイトルへ戻る
    if (e.key === 'Escape' && paused) {
        paused     = false;
        warpFactor = 1;   // 遷移演出中に戻った場合のワープ解除
        AudioManager.playSE('titleReturn');
        AudioManager.playBGM('title');
        gameState = 'title';
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});


// ============================================================
// 6-A. 星の更新・描画
// ============================================================

// 星を下に流す（宇宙を飛んでいる演出）
// warpFactor > 1 のときはステージ遷移のワープ加速
function updateStars() {
    stars.forEach(star => {
        star.y += star.speed * warpFactor;
        // 画面下を出たら上に戻す
        if (star.y > canvas.height) {
            star.y = 0;
            star.x = Math.random() * canvas.width;
        }
        // 明るさをランダムに揺らしてチカチカさせる
        star.brightness += (Math.random() - 0.5) * 0.05;
        star.brightness = Math.max(0.3, Math.min(1, star.brightness));
    });
}

function drawStars() {
    const streak = warpFactor > 1.05;   // ワープ中は星をラインに引き伸ばす
    stars.forEach(star => {
        if (streak) {
            const len = star.speed * warpFactor * 1.8;
            ctx.strokeStyle = `rgba(200, 220, 255, ${star.brightness * 0.9})`;
            ctx.lineWidth   = star.size * 0.8;
            ctx.beginPath();
            ctx.moveTo(star.x, star.y - len);
            ctx.lineTo(star.x, star.y);
            ctx.stroke();
        } else {
            ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness})`;
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}


// ============================================================
// 6-A-2. STAGE 2 背景（ネビュラ雲・宇宙塵）
// ============================================================
// ネビュラ雲：ゆっくり流れる大きなラジアルグラデーション（奥行き演出）
// 宇宙塵    ：手前を高速で流れる細いライン（スピード感・粒子感）
const nebulaClouds = [];
const NEBULA_COLORS = [[150, 60, 255], [60, 120, 255], [255, 60, 180], [40, 200, 255]];
for (let i = 0; i < 6; i++) {
    nebulaClouds.push({
        x: Math.random() * 800,
        y: Math.random() * 600,
        r: 140 + Math.random() * 160,
        c: NEBULA_COLORS[i % NEBULA_COLORS.length],
        a: 0.05 + Math.random() * 0.07,
        vy: 0.15 + Math.random() * 0.2
    });
}

const dust = [];
for (let i = 0; i < 40; i++) {
    dust.push({
        x: Math.random() * 800,
        y: Math.random() * 600,
        len: 6 + Math.random() * 10,
        speed: 3 + Math.random() * 4,
        a: 0.12 + Math.random() * 0.2,
        hue: Math.random() < 0.5 ? '180,220,255' : '210,160,255'
    });
}

function updateNebulaAndDust() {
    nebulaClouds.forEach(n => {
        n.y += n.vy * warpFactor;
        if (n.y - n.r > canvas.height) {
            n.y = -n.r;
            n.x = Math.random() * canvas.width;
        }
    });
    dust.forEach(d => {
        d.y += d.speed * warpFactor;
        if (d.y > canvas.height + d.len) {
            d.y = -d.len;
            d.x = Math.random() * canvas.width;
        }
    });
}

function drawNebula() {
    nebulaClouds.forEach(n => {
        const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
        g.addColorStop(0, `rgba(${n.c[0]},${n.c[1]},${n.c[2]},${n.a})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    });
}

function drawDust() {
    ctx.save();
    ctx.lineWidth = 1;
    dust.forEach(d => {
        ctx.strokeStyle = `rgba(${d.hue},${d.a})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x, d.y - d.len * (warpFactor > 1.05 ? warpFactor * 0.5 : 1));
        ctx.stroke();
    });
    ctx.restore();
}


// ============================================================
// 6-B. プレイヤーの更新・描画
// ============================================================

function updatePlayer() {
    // 左右上下の移動（画面端を超えないようにクランプ）
    if (keys['ArrowLeft'])  player.x = Math.max(player.width / 2, player.x - player.speed);
    if (keys['ArrowRight']) player.x = Math.min(canvas.width - player.width / 2, player.x + player.speed);
    if (keys['ArrowUp'])    player.y = Math.max(player.height / 2, player.y - player.speed);
    if (keys['ArrowDown'])  player.y = Math.min(canvas.height - player.height / 2, player.y + player.speed);
}

function drawPlayer() {
    const { x, y, width, height } = player;

    ctx.save(); // 描画状態を保存（他の描画に影響しないように）

    // --- エンジン炎（青い炎・ゆらぎ効果）---
    const flameLen = 18 + Math.random() * 12;

    // 左エンジン炎
    const gradL = ctx.createLinearGradient(x - 10, y + height / 2, x - 10, y + height / 2 + flameLen);
    gradL.addColorStop(0, 'rgba(80, 180, 255, 1)');
    gradL.addColorStop(0.4, 'rgba(30, 100, 255, 0.8)');
    gradL.addColorStop(1, 'rgba(0, 40, 180, 0)');
    ctx.fillStyle = gradL;
    ctx.beginPath();
    ctx.moveTo(x - 16, y + height / 2 - 2);
    ctx.lineTo(x - 10, y + height / 2 + flameLen);
    ctx.lineTo(x - 4,  y + height / 2 - 2);
    ctx.closePath();
    ctx.fill();

    // 右エンジン炎
    const gradR = ctx.createLinearGradient(x + 10, y + height / 2, x + 10, y + height / 2 + flameLen);
    gradR.addColorStop(0, 'rgba(80, 180, 255, 1)');
    gradR.addColorStop(0.4, 'rgba(30, 100, 255, 0.8)');
    gradR.addColorStop(1, 'rgba(0, 40, 180, 0)');
    ctx.fillStyle = gradR;
    ctx.beginPath();
    ctx.moveTo(x + 4,  y + height / 2 - 2);
    ctx.lineTo(x + 10, y + height / 2 + flameLen);
    ctx.lineTo(x + 16, y + height / 2 - 2);
    ctx.closePath();
    ctx.fill();

    // --- 機体本体（白ベース）---
    // メインボディ
    const bodyGrad = ctx.createLinearGradient(x - width / 2, y, x + width / 2, y);
    bodyGrad.addColorStop(0,   '#c0d8f0'); // 左端：やや青みがかった白
    bodyGrad.addColorStop(0.5, '#ffffff'); // 中央：純白
    bodyGrad.addColorStop(1,   '#c0d8f0'); // 右端：やや青みがかった白
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(x,              y - height / 2);      // 先端（上）
    ctx.lineTo(x + width / 2,  y + height / 2);      // 右下
    ctx.lineTo(x + width / 4,  y + height / 4);      // 右くびれ
    ctx.lineTo(x - width / 4,  y + height / 4);      // 左くびれ
    ctx.lineTo(x - width / 2,  y + height / 2);      // 左下
    ctx.closePath();
    ctx.fill();

    // 機体の輪郭（青いエッジ）
    ctx.strokeStyle = '#3399ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // --- 中央ライン（ボディの継ぎ目）---
    ctx.strokeStyle = 'rgba(100, 160, 220, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - height / 2 + 4);
    ctx.lineTo(x, y + height / 4);
    ctx.stroke();

    // --- コックピット（青みがかった暗色）---
    ctx.fillStyle = '#001833';
    ctx.beginPath();
    ctx.ellipse(x, y - height / 8, width / 5.5, height / 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // コックピット枠（青いリング）
    ctx.strokeStyle = '#3399ff';
    ctx.lineWidth = 1;
    ctx.stroke();

    // コックピットのハイライト（青白い反射）
    ctx.fillStyle = 'rgba(150, 210, 255, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x - 2, y - height / 7, width / 10, height / 14, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // --- 左右ウイング：青いアクセントライン ---
    ctx.strokeStyle = '#2288ff';
    ctx.lineWidth = 2;
    // 左ウイング
    ctx.beginPath();
    ctx.moveTo(x - width / 4, y + height / 6);
    ctx.lineTo(x - width / 2 + 4, y + height / 2 - 2);
    ctx.stroke();
    // 右ウイング
    ctx.beginPath();
    ctx.moveTo(x + width / 4, y + height / 6);
    ctx.lineTo(x + width / 2 - 4, y + height / 2 - 2);
    ctx.stroke();

    // ウイングの青いグロー
    ctx.save();
    ctx.shadowBlur = 8;
    ctx.shadowColor = '#2288ff';
    ctx.strokeStyle = 'rgba(50, 150, 255, 0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - width / 4, y + height / 6);
    ctx.lineTo(x - width / 2 + 4, y + height / 2 - 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + width / 4, y + height / 6);
    ctx.lineTo(x + width / 2 - 4, y + height / 2 - 2);
    ctx.stroke();
    ctx.restore();

    // --- LEVEL 4: 青いエネルギーリング ---
    if (powerLevel >= 4) {
        const t  = Date.now() * 0.004;
        const r1 = 40 + Math.sin(t)       * 4;   // 外リング（脈動）
        const r2 = 28 + Math.sin(t + 1.5) * 3;   // 内リング（逆位相気味）
        const a1 = 0.55 + Math.sin(t)       * 0.25;
        const a2 = 0.40 + Math.sin(t + 1.5) * 0.20;

        ctx.save();
        // 外リング
        ctx.shadowBlur  = 22;
        ctx.shadowColor = '#00ddff';
        ctx.strokeStyle = `rgba(0, 210, 255, ${a1})`;
        ctx.lineWidth   = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, r1, 0, Math.PI * 2);
        ctx.stroke();

        // 内リング
        ctx.shadowBlur  = 14;
        ctx.shadowColor = '#44eeff';
        ctx.strokeStyle = `rgba(80, 230, 255, ${a2})`;
        ctx.lineWidth   = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, r2, 0, Math.PI * 2);
        ctx.stroke();

        // 放電スパーク（6本の短いライン）
        ctx.strokeStyle = `rgba(160, 240, 255, ${a1 * 0.8})`;
        ctx.lineWidth   = 1;
        for (let i = 0; i < 6; i++) {
            const angle  = (i / 6) * Math.PI * 2 + t;
            const startR = r2 + 4;
            const endR   = r1 - 4;
            ctx.beginPath();
            ctx.moveTo(x + Math.cos(angle) * startR, y + Math.sin(angle) * startR);
            ctx.lineTo(x + Math.cos(angle) * endR,   y + Math.sin(angle) * endR);
            ctx.stroke();
        }
        ctx.restore();
    }

    ctx.restore(); // 描画状態を元に戻す
}


// ============================================================
// 6-C. ビームの更新・描画
// ============================================================

function updateBeams() {
    for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i];
        b.x += b.vx || 0;
        b.y += b.vy !== undefined ? b.vy : -b.speed;
        // 画面外（上・左右）に出たら削除
        if (b.y < -40 || b.x < -40 || b.x > canvas.width + 40) {
            beams.splice(i, 1);
        }
    }
}

function drawBeams() {
    beams.forEach(beam => {
        ctx.save();

        if (beam.special) {
            // SPECIAL レーザー（シアン・超太・超発光）
            ctx.shadowBlur  = 50;
            ctx.shadowColor = '#00eeff';

            // 最外グロー
            ctx.fillStyle = 'rgba(0, 200, 255, 0.18)';
            ctx.fillRect(
                beam.x - beam.width * 2,
                beam.y - beam.height / 2,
                beam.width * 4,
                beam.height
            );
            // 外グロー
            ctx.fillStyle = 'rgba(0, 180, 255, 0.45)';
            ctx.fillRect(
                beam.x - beam.width,
                beam.y - beam.height / 2,
                beam.width * 2,
                beam.height
            );
            // 本体（シアン）
            ctx.fillStyle = '#00ccff';
            ctx.fillRect(
                beam.x - beam.width / 2,
                beam.y - beam.height / 2,
                beam.width,
                beam.height
            );
            // 芯（白）
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(
                beam.x - 4,
                beam.y - beam.height / 2,
                8,
                beam.height
            );
        } else if (beam.laser) {
            // LEVEL 3 レーザー（青・太・発光強）
            ctx.shadowBlur  = 28;
            ctx.shadowColor = '#0088ff';

            // 外側グロー
            ctx.fillStyle = 'rgba(0, 140, 255, 0.5)';
            ctx.fillRect(
                beam.x - beam.width,
                beam.y - beam.height / 2,
                beam.width * 2,
                beam.height
            );
            // 本体（青）
            ctx.fillStyle = '#44aaff';
            ctx.fillRect(
                beam.x - beam.width / 2,
                beam.y - beam.height / 2,
                beam.width,
                beam.height
            );
            // 芯（白）
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(
                beam.x - 2,
                beam.y - beam.height / 2,
                4,
                beam.height
            );
        } else {
            // LEVEL 1 / 2 ビーム（黄色）
            ctx.shadowBlur  = 14;
            ctx.shadowColor = '#ffff00';

            ctx.fillStyle = '#ffff44';
            ctx.fillRect(
                beam.x - beam.width / 2,
                beam.y - beam.height / 2,
                beam.width,
                beam.height
            );
            // 芯（白）
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(
                beam.x - 1,
                beam.y - beam.height / 2,
                2,
                beam.height
            );
        }

        ctx.restore();
    });
}


// ============================================================
// 6-D. 敵機の更新・描画
// ============================================================

function updateEnemies(now) {
    // stage / stage2 フェーズのみ新しい敵を出現させる（Stage2は出現間隔短め）
    const spawnInterval = currentStage === 2 ? 1500 : ENEMY_SPAWN_INTERVAL;
    if ((gamePhase === 'stage' || gamePhase === 'stage2') && now - lastEnemySpawnTime > spawnInterval) {
        spawnEnemy();
        lastEnemySpawnTime = now;
    }

    // 敵を下に移動させ、画面外に出たら削除
    // 一定間隔で弾を発射する
    for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        en.y += en.speed;

        // Wave 2 敵：サイン波で左右に揺れる
        if (en.waveAmp !== undefined) {
            en.x = en.baseX + Math.sin(now * en.waveFreq + en.wavePhase) * en.waveAmp;
            // 念のため画面内にクランプ
            en.x = Math.max(en.width / 2, Math.min(canvas.width - en.width / 2, en.x));
        }

        // STAGE 2 ハンター：プレイヤーのX座標へ緩やかに追尾
        if (en.type === 'hunter') {
            en.x += (player.x - en.x) * 0.012;
            en.x = Math.max(en.width / 2, Math.min(canvas.width - en.width / 2, en.x));
        }

        if (en.y > canvas.height + 60) {
            enemies.splice(i, 1);
            continue;
        }
        // 発射タイミングチェック（画面内に入ってから撃つ）
        if (en.y > 0 && now - en.lastShotTime > (en.shotInterval || ENEMY_SHOT_INTERVAL)) {
            if (en.s2) {
                // STAGE 2：プレイヤー狙いのプラズマオーブ
                const dx   = player.x - en.x;
                const dy   = player.y - en.y;
                const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                const spd  = 3.0;
                enemyBullets.push({
                    x: en.x, y: en.y + en.height / 2,
                    width: 9, height: 9,
                    vx: (dx / dist) * spd,
                    vy: (dy / dist) * spd,
                    plasma: true
                });
            } else if (en.waveAmp !== undefined) {
                // Wave 2：プレイヤーの現在位置を狙って発射
                const dx   = player.x - en.x;
                const dy   = player.y - en.y;
                const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                const spd  = 2.8;
                enemyBullets.push({
                    x: en.x, y: en.y + en.height / 2,
                    width: 6, height: 12,
                    vx: (dx / dist) * spd,
                    vy: (dy / dist) * spd,
                    aimed: true
                });
            } else {
                // Wave 1：従来通り真下へ
                enemyBullets.push({
                    x:      en.x,
                    y:      en.y + en.height / 2,
                    width:  6,
                    height: 12,
                    speed:  3
                });
            }
            en.lastShotTime = now;
        }
    }
}

// STAGE 2 敵ビジュアル（ダート型・紫／マゼンタ発光・残像付き）
function drawEnemy2(e) {
    const { x, y, width, height, type } = e;
    ctx.save();

    // --- 残像（進行方向の逆側に薄いシルエット）---
    ctx.globalAlpha = 0.20;
    ctx.fillStyle = type === 'hunter' ? '#ff44cc' : '#8844ff';
    ctx.beginPath();
    ctx.moveTo(x,             y + height / 2 - 14);
    ctx.lineTo(x + width / 3, y - height / 2 - 10);
    ctx.lineTo(x - width / 3, y - height / 2 - 10);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // --- 機体本体（下向きの鋭角ダート型）---
    const grad = ctx.createLinearGradient(x, y - height / 2, x, y + height / 2);
    if (type === 'hunter') {
        grad.addColorStop(0, '#3a1030');
        grad.addColorStop(1, '#1a0518');
    } else {
        grad.addColorStop(0, '#241040');
        grad.addColorStop(1, '#0e0520');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x,             y + height / 2);   // 下先端
    ctx.lineTo(x + width / 2, y - height / 6);
    ctx.lineTo(x + width / 4, y - height / 2);
    ctx.lineTo(x - width / 4, y - height / 2);
    ctx.lineTo(x - width / 2, y - height / 6);
    ctx.closePath();
    ctx.fill();

    // 発光輪郭
    const edge = type === 'hunter' ? '#ff44cc' : '#9955ff';
    ctx.shadowBlur = 10; ctx.shadowColor = edge;
    ctx.strokeStyle = edge; ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 中央発光コア
    ctx.shadowBlur = 12; ctx.shadowColor = edge;
    ctx.fillStyle = type === 'hunter' ? '#ff88dd' : '#bb88ff';
    ctx.beginPath(); ctx.arc(x, y - 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y - 2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;

    // エンジングロー（上部）
    const fl = 10 + Math.random() * 8;
    const eg = ctx.createLinearGradient(x, y - height / 2, x, y - height / 2 - fl);
    eg.addColorStop(0, type === 'hunter' ? 'rgba(255,80,200,0.85)' : 'rgba(140,80,255,0.85)');
    eg.addColorStop(1, 'rgba(60,0,120,0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.moveTo(x - 7, y - height / 2 + 2);
    ctx.lineTo(x,     y - height / 2 - fl);
    ctx.lineTo(x + 7, y - height / 2 + 2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawEnemy(e) {
    if (e.s2) { drawEnemy2(e); return; }

    const { x, y, width, height } = e;

    ctx.save();

    // --- 機体本体（ダークグレー、下向きの鋭角なボディ）---
    // 左右対称の六角形に近い形。頂点が下（プレイヤーとは逆向き）
    const bodyGrad = ctx.createLinearGradient(x, y - height / 2, x, y + height / 2);
    bodyGrad.addColorStop(0, '#5a5a6a'); // 上：やや明るいグレー
    bodyGrad.addColorStop(1, '#2a2a36'); // 下：暗いグレー
    ctx.fillStyle = bodyGrad;

    ctx.beginPath();
    ctx.moveTo(x,              y + height / 2);  // 下先端
    ctx.lineTo(x + width / 2,  y - height / 4);  // 右下
    ctx.lineTo(x + width / 3,  y - height / 2);  // 右上
    ctx.lineTo(x - width / 3,  y - height / 2);  // 左上
    ctx.lineTo(x - width / 2,  y - height / 4);  // 左下
    ctx.closePath();
    ctx.fill();

    // 輪郭（暗めの赤でプレイヤーと差別化）
    ctx.strokeStyle = '#cc3333';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // --- 中央ライン（機体の継ぎ目）---
    ctx.strokeStyle = 'rgba(180, 80, 80, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - height / 2 + 4);
    ctx.lineTo(x, y + height / 2 - 4);
    ctx.stroke();

    // --- コックピット（赤みがかった暗色）---
    ctx.fillStyle = '#1a0808';
    ctx.beginPath();
    ctx.ellipse(x, y - height / 8, width / 6, height / 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#993333';
    ctx.lineWidth = 1;
    ctx.stroke();

    // --- 左右ウイングの赤いアクセントライン ---
    ctx.strokeStyle = 'rgba(200, 60, 60, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - width / 3, y - height / 4);
    ctx.lineTo(x - width / 2, y - height / 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + width / 3, y - height / 4);
    ctx.lineTo(x + width / 2, y - height / 4);
    ctx.stroke();

    // --- エンジン（上部に小さい赤い炎）---
    const flameLen = 8 + Math.random() * 6;
    const eGrad = ctx.createLinearGradient(x, y - height / 2, x, y - height / 2 - flameLen);
    eGrad.addColorStop(0, 'rgba(220, 80, 40, 0.9)');
    eGrad.addColorStop(1, 'rgba(200, 40, 0, 0)');
    ctx.fillStyle = eGrad;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - height / 2 + 2);
    ctx.lineTo(x,     y - height / 2 - flameLen);
    ctx.lineTo(x + 8, y - height / 2 + 2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawEnemies() {
    enemies.forEach(e => drawEnemy(e));
}


// ============================================================
// 6-D-2. 敵弾の更新・描画
// ============================================================

function updateEnemyBullets() {
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i];
        if (b.vx !== undefined) {
            // Wave 2 狙い撃ち弾：vx/vy で斜め移動
            b.x += b.vx;
            b.y += b.vy;
        } else {
            // Wave 1 直下弾
            b.y += b.speed;
        }
        // 画面外（下・左右）で削除
        if (b.y > canvas.height + 20 || b.x < -20 || b.x > canvas.width + 20) {
            enemyBullets.splice(i, 1);
        }
    }
}

function drawEnemyBullets() {
    enemyBullets.forEach(b => {
        ctx.save();

        if (b.plasma) {
            // STAGE 2 プラズマオーブ（紫発光の球体）
            ctx.shadowBlur  = 16;
            ctx.shadowColor = '#cc66ff';
            const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 7);
            g.addColorStop(0,   '#ffffff');
            g.addColorStop(0.4, '#dd99ff');
            g.addColorStop(1,   'rgba(120, 40, 220, 0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill();
        } else if (b.aimed) {
            // Wave 2 狙い撃ち弾（オレンジ）
            ctx.shadowBlur  = 14;
            ctx.shadowColor = '#ff8800';
            ctx.fillStyle   = '#ff6600';
            ctx.fillRect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height);
            ctx.fillStyle = '#ffddaa';
            ctx.fillRect(b.x - 1.5, b.y - b.height / 2, 3, b.height);
        } else {
            // Wave 1 直下弾（赤）
            ctx.shadowBlur  = 12;
            ctx.shadowColor = '#ff4444';
            ctx.fillStyle   = '#ff3333';
            ctx.fillRect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height);
            ctx.fillStyle = '#ffaaaa';
            ctx.fillRect(b.x - 1.5, b.y - b.height / 2, 3, b.height);
        }

        ctx.restore();
    });
}


// ============================================================
// 6-E-2. パワーアップアイテム
// ============================================================
const items = [];

function updateItems() {
    items.forEach(item => {
        item.y    += item.speed;
        item.pulse += 0.08; // 発光のゆらぎ用カウンタ
    });
    // 画面外に出たら削除
    for (let i = items.length - 1; i >= 0; i--) {
        if (items[i].y > canvas.height + 20) items.splice(i, 1);
    }
}

function drawItems() {
    items.forEach(item => {
        const glow = Math.sin(item.pulse) * 0.25 + 0.75; // 0.5〜1.0でゆらぐ
        ctx.save();
        ctx.shadowBlur  = 18;
        ctx.shadowColor = '#44aaff';

        // 外側の光輪
        ctx.globalAlpha = glow * 0.4;
        ctx.fillStyle   = '#44aaff';
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius * 1.5, 0, Math.PI * 2);
        ctx.fill();

        // アイテム本体（青い円）
        ctx.globalAlpha = glow;
        ctx.fillStyle   = '#2288ff';
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
        ctx.fill();

        // 中心の白いコア
        ctx.fillStyle = '#cce8ff';
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    });
}


// ============================================================
// 6-E-3. アイテム取得エフェクト
// ============================================================
const pickupEffects = [];

function createPickupEffect(x, y) {
    // 外に広がるリングを3重に生成してリッチに見せる
    for (let i = 0; i < 3; i++) {
        pickupEffects.push({
            x, y,
            radius: 5 + i * 6,
            life:   1.0 - i * 0.15
        });
    }
}

function updatePickupEffects() {
    for (let i = pickupEffects.length - 1; i >= 0; i--) {
        pickupEffects[i].radius += 4;
        pickupEffects[i].life   -= 0.06;
        if (pickupEffects[i].life <= 0) pickupEffects.splice(i, 1);
    }
}

function drawPickupEffects() {
    pickupEffects.forEach(e => {
        ctx.save();
        ctx.globalAlpha  = e.life;
        ctx.strokeStyle  = '#44aaff';
        ctx.lineWidth    = 2;
        ctx.shadowBlur   = 12;
        ctx.shadowColor  = '#44aaff';
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    });
}


// ============================================================
// 6-F. 爆発エフェクト
// ============================================================
// 命中時に複数のパーティクル（小さな丸）を飛ばして爆発を表現する
// 各パーティクルは広がりながらフェードアウトする
const explosions = [];

function createExplosion(x, y, palette) {
    // パーティクル過剰生成によるパフォーマンス低下を防ぐ上限
    if (explosions.length > 300) return;
    const PARTICLE_COUNT = 12;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const angle  = (Math.PI * 2 / PARTICLE_COUNT) * i + Math.random() * 0.3;
        const speed  = 1.5 + Math.random() * 3;
        // 色はオレンジ〜黄色〜白のどれかをランダムに（palette指定で差し替え可）
        const colors = palette || ['#ffffff', '#ffee66', '#ffaa22', '#ff6600', '#ff3300'];
        explosions.push({
            x,
            y,
            vx:     Math.cos(angle) * speed,  // X方向の速度
            vy:     Math.sin(angle) * speed,  // Y方向の速度
            radius: 2 + Math.random() * 3,    // 初期半径
            life:   1.0,                      // 残り寿命（1.0 → 0.0）
            decay:  0.04 + Math.random() * 0.03, // 寿命の減り方
            color:  colors[Math.floor(Math.random() * colors.length)]
        });
    }
}

function updateExplosions() {
    for (let i = explosions.length - 1; i >= 0; i--) {
        const p = explosions[i];
        p.x    += p.vx;
        p.y    += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) {
            explosions.splice(i, 1); // 寿命が尽きたら削除
        }
    }
}

// ボス撃破時の大爆発（複数の爆発を一気に生成）
function createBigExplosion(x, y, w, h, palette) {
    for (let i = 0; i < 14; i++) {
        const ex = x + (Math.random() - 0.5) * w * 1.2;
        const ey = y + (Math.random() - 0.5) * h * 1.2;
        createExplosion(ex, ey, palette);
    }
}

function drawExplosions() {
    explosions.forEach(p => {
        ctx.save();
        ctx.globalAlpha = p.life; // 寿命に応じて透明になる
        ctx.shadowBlur  = 8;
        ctx.shadowColor = p.color;
        ctx.fillStyle   = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * p.life, 0, Math.PI * 2); // 縮みながら消える
        ctx.fill();
        ctx.restore();
    });
}


// ボス弾の配列・発射間隔
const bossBullets = [];
const BOSS_SHOT_INTERVAL = 2000; // 2秒に1発


// ============================================================
// 6-H. ボス（仮実装）
// ============================================================

function spawnBoss() {
    // ── STAGE 2 最終ボス「NEBULA DREADNOUGHT」──
    // コア狙い撃ちの仕様は Stage1 と同じ。攻撃は5WAY扇と狙い3連の交互。
    if (currentStage === 2) {
        boss = {
            x:            canvas.width / 2,
            y:            -120,
            width:        180,
            height:       110,
            speed:        0.55,
            targetY:      140,
            arrived:      false,
            vx:           0.9,
            movePhase:    0,
            volley:       0,     // 攻撃パターン交互切替カウンタ
            s2:           true,
            hp:           36,
            maxHp:        36,
            shotInterval: 2000,  // 攻撃間隔（隙をやや広めに）
            lastShotTime: Date.now() + 2000
        };
        return;
    }

    boss = {
        x:            canvas.width / 2,
        y:            -110,
        width:        160,
        height:       100,
        speed:        0.5,
        targetY:      130,
        arrived:      false,
        vx:           0.7,    // 左右往復速度
        movePhase:    0,      // 前後サイン波の位相
        hp:           30,
        maxHp:        30,
        lastShotTime: Date.now() + 2000
    };
}

function updateBoss() {
    if (!boss) return;

    // 所定位置まで降りてくる
    if (!boss.arrived) {
        boss.y += boss.speed;
        if (boss.y >= boss.targetY) {
            boss.y       = boss.targetY;
            boss.arrived = true;
        }
    }

    // 到着後：前後左右に漂う + 5WAY弾発射
    if (boss.arrived) {
        // --- 左右往復 ---
        boss.x += boss.vx;
        const hMargin = boss.width / 2 + 10;
        if (boss.x >= canvas.width - hMargin) {
            boss.x  = canvas.width - hMargin;
            boss.vx = -Math.abs(boss.vx);
        } else if (boss.x <= hMargin) {
            boss.x  = hMargin;
            boss.vx =  Math.abs(boss.vx);
        }

        // --- 前後（上下）サイン波 ---
        // targetY を中心に ±55px 揺れる（最大y=185、プレイヤーまで十分な距離を維持）
        boss.movePhase += 0.007;
        boss.y = boss.targetY + Math.sin(boss.movePhase) * 55;

        // --- 弾発射 ---
        const now = Date.now();
        if (now - boss.lastShotTime >= (boss.shotInterval || BOSS_SHOT_INTERVAL)) {
            if (boss.s2) {
                // STAGE 2：5WAY扇状プラズマ ⇔ プレイヤー狙い3連プラズマ の交互
                if (boss.volley % 2 === 0) {
                    // 攻撃A：5WAY扇状プラズマ（弾速控えめ・回避ルートを確保）
                    [-40, -20, 0, 20, 40].forEach(deg => {
                        const rad = deg * Math.PI / 180, spd = 2.4;
                        bossBullets.push({
                            x: boss.x, y: boss.y + boss.height / 2,
                            width: 10, height: 10,
                            vx: Math.sin(rad) * spd,
                            vy: Math.cos(rad) * spd,
                            plasma: true
                        });
                    });
                } else {
                    // 攻撃B：プレイヤー狙い3連プラズマ
                    // 拡散をやや広め（±15°）にして、小さな横移動で中央弾を
                    // かわせば左右の弾に当たらない「回避レーン」を作る
                    const dx   = player.x - boss.x;
                    const dy   = player.y - boss.y;
                    const base = Math.atan2(dy, dx);
                    [-0.26, 0, 0.26].forEach(off => {
                        const spd = 2.8;
                        bossBullets.push({
                            x: boss.x, y: boss.y + boss.height / 2,
                            width: 10, height: 10,
                            vx: Math.cos(base + off) * spd,
                            vy: Math.sin(base + off) * spd,
                            plasma: true
                        });
                    });
                }
                boss.volley++;
            } else {
                // STAGE 1：扇状3WAY
                const spd     = 2.5;
                const angles  = [-30, 0, 30]; // 真下を0°として左右に扇状（3WAY）
                const bBase   = { y: boss.y + boss.height / 2, width: 10, height: 20 };
                angles.forEach(deg => {
                    const rad = deg * Math.PI / 180;
                    bossBullets.push({
                        ...bBase,
                        x:  boss.x,
                        vx: Math.sin(rad) * spd,
                        vy: Math.cos(rad) * spd
                    });
                });
            }
            boss.lastShotTime = now;
        }
    }
}

// STAGE 2 最終ボス「NEBULA DREADNOUGHT」ビジュアル
// 深紫の広翼ドレッドノート＋シアンの脈動コア＋回転エネルギーリング
function drawBoss2() {
    const { x, y } = boss;
    const t = Date.now() * 0.003;
    ctx.save();

    const HW  = 160;  // 視覚的な半幅
    const TOP = 56;   // 上方向の高さ
    const BOT = 48;   // 下方向の高さ

    // L0: エンジングロー（4基・シアン）
    const engXs = [x - 110, x - 40, x + 40, x + 110];
    ctx.fillStyle = '#0a0518';
    engXs.forEach(ex => ctx.fillRect(ex - 12, y + BOT - 14, 24, 14));
    ctx.shadowBlur = 16; ctx.shadowColor = '#44ccff';
    ctx.fillStyle  = '#2288cc';
    engXs.forEach(ex => ctx.fillRect(ex - 12, y + BOT - 5, 24, 5));
    ctx.shadowBlur = 0;

    // L1: 全体シルエット（広翼・深紫）
    const sil = ctx.createLinearGradient(x - HW, y, x + HW, y);
    sil.addColorStop(0,   '#0c0518');
    sil.addColorStop(0.2, '#1c0c34');
    sil.addColorStop(0.5, '#261444');
    sil.addColorStop(0.8, '#1c0c34');
    sil.addColorStop(1,   '#0c0518');
    ctx.fillStyle = sil;
    ctx.beginPath();
    ctx.moveTo(x - HW + 14, y - 20);
    ctx.lineTo(x - HW,      y + 2);
    ctx.lineTo(x - HW + 6,  y + 30);
    ctx.lineTo(x - HW + 22, y + BOT);
    ctx.lineTo(x - 40,      y + BOT);
    ctx.lineTo(x - 20,      y + BOT + 8);
    ctx.lineTo(x + 20,      y + BOT + 8);
    ctx.lineTo(x + 40,      y + BOT);
    ctx.lineTo(x + HW - 22, y + BOT);
    ctx.lineTo(x + HW - 6,  y + 30);
    ctx.lineTo(x + HW,      y + 2);
    ctx.lineTo(x + HW - 14, y - 20);
    ctx.lineTo(x + 52,      y - TOP + 16);
    ctx.lineTo(x + 24,      y - TOP);
    ctx.lineTo(x - 24,      y - TOP);
    ctx.lineTo(x - 52,      y - TOP + 16);
    ctx.closePath();
    ctx.fill();

    // 輪郭（紫発光アウトライン）
    ctx.shadowBlur = 16; ctx.shadowColor = '#cc22ff';
    ctx.strokeStyle = '#8833cc'; ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // L2: 翼の発光ストライプ（マゼンタ→シアン グラデーション）
    [-1, 1].forEach(side => {
        const g = ctx.createLinearGradient(x + side * 60, y, x + side * HW, y);
        g.addColorStop(0, 'rgba(255, 60, 220, 0.85)');
        g.addColorStop(1, 'rgba(60, 200, 255, 0.15)');
        ctx.shadowBlur = 10; ctx.shadowColor = '#ff44dd';
        ctx.fillStyle = g;
        [y - 8, y + 6, y + 20].forEach(sy => {
            const sx = side === -1 ? x - HW + 8 : x + 60;
            ctx.fillRect(sx, sy, HW - 68, 4);
        });
    });
    ctx.shadowBlur = 0;

    // L3: 中央ハル（八角形）
    const hull = ctx.createLinearGradient(x, y - TOP, x, y + BOT);
    hull.addColorStop(0,   '#38185c');
    hull.addColorStop(0.5, '#241040');
    hull.addColorStop(1,   '#120824');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(x - 20, y - TOP);
    ctx.lineTo(x + 20, y - TOP);
    ctx.lineTo(x + 56, y - TOP + 22);
    ctx.lineTo(x + 60, y + BOT - 18);
    ctx.lineTo(x + 38, y + BOT);
    ctx.lineTo(x - 38, y + BOT);
    ctx.lineTo(x - 60, y + BOT - 18);
    ctx.lineTo(x - 56, y - TOP + 22);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 22; ctx.shadowColor = '#dd33ff';
    ctx.strokeStyle = '#aa33dd'; ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // L4: ブリッジタワー
    ctx.fillStyle = '#2a1248';
    ctx.fillRect(x - 18, y - TOP - 12, 36, 14);
    ctx.fillRect(x - 10, y - TOP - 24, 20, 13);
    ctx.strokeStyle = 'rgba(200, 80, 255, 0.6)'; ctx.lineWidth = 1;
    ctx.strokeRect(x - 18, y - TOP - 12, 36, 14);
    ctx.strokeRect(x - 10, y - TOP - 24, 20, 13);

    // L5: 回転エネルギーリング（コアの周囲・2本が逆回転）
    ctx.shadowBlur = 18; ctx.shadowColor = '#44eeff';
    ctx.strokeStyle = `rgba(80, 220, 255, ${0.5 + Math.sin(t * 2) * 0.25})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 30, 12, t, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y, 30, 12, -t + 1.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // L6: コア（シアン脈動・判定は Stage1 と同じ中心14px）
    const pr = 16 + Math.sin(t * 2.4) * 1.5;
    ctx.shadowBlur = 34; ctx.shadowColor = '#44eeff';
    ctx.fillStyle = '#0aa8cc';
    ctx.beginPath(); ctx.arc(x, y, pr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#66eeff';
    ctx.beginPath(); ctx.arc(x, y, pr * 0.56, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, pr * 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
}

function drawBoss() {
    if (!boss) return;
    if (boss.s2) { drawBoss2(); return; }
    const { x, y, width, height } = boss;
    ctx.save();

    // ================================================================
    // 巨大母艦ビジュアル v2（多層デッキ・広翼構造）
    // 視覚幅 ±150px。判定・コア位置・HP・攻撃は変更なし。
    // ================================================================
    const HW  = 150;  // 視覚的な半幅
    const TOP = 52;   // 上方向の高さ
    const BOT = 44;   // 下方向の高さ

    // ─────────────────────────────────────────────────
    // L0: エンジンポッド（最奥・4基）
    // ─────────────────────────────────────────────────
    const engXs = [x - 100, x - 36, x + 36, x + 100];
    ctx.fillStyle = '#0b0b14';
    engXs.forEach(ex => ctx.fillRect(ex - 13, y + BOT - 14, 26, 14));
    ctx.shadowBlur = 14; ctx.shadowColor = '#ff2800';
    ctx.fillStyle  = '#cc2000';
    engXs.forEach(ex => ctx.fillRect(ex - 13, y + BOT - 5, 26, 5));
    ctx.shadowBlur = 0;

    // ─────────────────────────────────────────────────
    // L1: 最外部翼（艦全体の大きなシルエット）
    // ─────────────────────────────────────────────────
    const silGrad = ctx.createLinearGradient(x - HW, y, x + HW, y);
    silGrad.addColorStop(0,   '#0c0c15');
    silGrad.addColorStop(0.18,'#181826');
    silGrad.addColorStop(0.45,'#20202e');
    silGrad.addColorStop(0.55,'#20202e');
    silGrad.addColorStop(0.82,'#181826');
    silGrad.addColorStop(1,   '#0c0c15');
    ctx.fillStyle = silGrad;

    ctx.beginPath();
    ctx.moveTo(x - HW + 12,  y - 16);   // 左翼上端
    ctx.lineTo(x - HW,        y -  5);
    ctx.lineTo(x - HW,        y + 26);
    ctx.lineTo(x - HW + 14,   y + BOT); // 左翼下端
    ctx.lineTo(x - 50,        y + BOT);
    ctx.lineTo(x - 25,        y + BOT + 6);
    ctx.lineTo(x + 25,        y + BOT + 6);
    ctx.lineTo(x + 50,        y + BOT);
    ctx.lineTo(x + HW - 14,   y + BOT);
    ctx.lineTo(x + HW,        y + 26);
    ctx.lineTo(x + HW,        y -  5);
    ctx.lineTo(x + HW - 12,   y - 16);  // 右翼上端
    ctx.lineTo(x + 48,        y - TOP + 18);
    ctx.lineTo(x + 22,        y - TOP);
    ctx.lineTo(x - 22,        y - TOP);
    ctx.lineTo(x - 48,        y - TOP + 18);
    ctx.closePath();
    ctx.fill();

    // 全体輪郭（赤発光アウトライン）
    ctx.shadowBlur  = 12; ctx.shadowColor = '#dd1010';
    ctx.strokeStyle = '#991515'; ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // ─────────────────────────────────────────────────
    // L2: 中央デッキ帯（横に走る厚みのある構造体）
    // ─────────────────────────────────────────────────
    const deckGrad = ctx.createLinearGradient(x, y - 22, x, y + 22);
    deckGrad.addColorStop(0,   '#2e2e3e');
    deckGrad.addColorStop(0.5, '#252534');
    deckGrad.addColorStop(1,   '#1a1a28');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(x - HW + 5, y - 22, (HW - 5) * 2, 44);

    // デッキ上下の区切りライン
    ctx.strokeStyle = 'rgba(140, 20, 20, 0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - HW + 5, y - 22); ctx.lineTo(x + HW - 5, y - 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - HW + 5, y + 22); ctx.lineTo(x + HW - 5, y + 22); ctx.stroke();

    // ─────────────────────────────────────────────────
    // L3: 赤い発光ストライプ（翼の横ライン）
    // ─────────────────────────────────────────────────
    ctx.shadowBlur  = 10; ctx.shadowColor = '#ff1800';
    ctx.fillStyle   = '#cc1400';
    // 左翼ストライプ（3本）
    const stripeW = HW - 60;  // 左端から中央体まで
    [y - 10, y + 2, y + 14].forEach(sy => {
        ctx.fillRect(x - HW + 5, sy, stripeW, 4);
    });
    // 右翼ストライプ（3本・鏡像）
    [y - 10, y + 2, y + 14].forEach(sy => {
        ctx.fillRect(x + 55,     sy, stripeW, 4);
    });
    ctx.shadowBlur = 0;

    // ─────────────────────────────────────────────────
    // L4: 中央本体ハル（厚みのある八角形）
    // ─────────────────────────────────────────────────
    const coreHullGrad = ctx.createLinearGradient(x, y - TOP, x, y + BOT);
    coreHullGrad.addColorStop(0,   '#3e3e52');
    coreHullGrad.addColorStop(0.3, '#2e2e42');
    coreHullGrad.addColorStop(0.7, '#222234');
    coreHullGrad.addColorStop(1,   '#181825');
    ctx.fillStyle = coreHullGrad;

    ctx.beginPath();
    ctx.moveTo(x - 18,  y - TOP);
    ctx.lineTo(x + 18,  y - TOP);
    ctx.lineTo(x + 52,  y - TOP + 20);
    ctx.lineTo(x + 56,  y + BOT - 18);
    ctx.lineTo(x + 36,  y + BOT);
    ctx.lineTo(x - 36,  y + BOT);
    ctx.lineTo(x - 56,  y + BOT - 18);
    ctx.lineTo(x - 52,  y - TOP + 20);
    ctx.closePath();
    ctx.fill();

    // 中央ハル赤縁取り（より強い発光）
    ctx.shadowBlur  = 20; ctx.shadowColor = '#ff1010';
    ctx.strokeStyle = '#cc1818'; ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // ─────────────────────────────────────────────────
    // L5: 翼上の砲塔・装甲ブロック
    // ─────────────────────────────────────────────────
    ctx.fillStyle = '#1e1e2c';
    // 外翼砲塔（左右各2基）
    const turretDefs = [
        [x - HW + 8,   y - 22, 20, 10],
        [x - HW + 8,   y - 32,  8, 11],
        [x - 105,      y - 26, 16,  8],
        [x + HW - 28,  y - 22, 20, 10],
        [x + HW - 16,  y - 32,  8, 11],
        [x + 89,       y - 26, 16,  8],
    ];
    turretDefs.forEach(([tx, ty, tw, th]) => {
        ctx.fillRect(tx, ty, tw, th);
        ctx.strokeStyle = 'rgba(150, 20, 20, 0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, ty, tw, th);
    });

    // ─────────────────────────────────────────────────
    // L6: 上部ブリッジ構造（中央3段タワー＋サイド）
    // ─────────────────────────────────────────────────
    ctx.fillStyle = '#252538';
    // 中央タワー（3段）
    ctx.fillRect(x - 16,  y - TOP - 10, 32, 12);
    ctx.fillRect(x - 10,  y - TOP - 21, 20, 12);
    ctx.fillRect(x -  5,  y - TOP - 30,  10, 10);
    // サイドブリッジ
    ctx.fillRect(x - 48,  y - TOP -  4, 20,  8);
    ctx.fillRect(x + 28,  y - TOP -  4, 20,  8);
    ctx.fillRect(x - 40,  y - TOP - 12,  8,  9);
    ctx.fillRect(x + 32,  y - TOP - 12,  8,  9);

    ctx.strokeStyle = 'rgba(160, 22, 22, 0.7)'; ctx.lineWidth = 1;
    ctx.strokeRect(x - 16,  y - TOP - 10, 32, 12);
    ctx.strokeRect(x - 10,  y - TOP - 21, 20, 12);
    ctx.strokeRect(x -  5,  y - TOP - 30, 10, 10);
    ctx.strokeRect(x - 48,  y - TOP -  4, 20,  8);
    ctx.strokeRect(x + 28,  y - TOP -  4, 20,  8);

    // ─────────────────────────────────────────────────
    // L7: パネルライン（細部）
    // ─────────────────────────────────────────────────
    ctx.strokeStyle = 'rgba(130, 18, 18, 0.28)'; ctx.lineWidth = 1;
    // 翼の縦区切り（左右）
    [-120, -92, -68].forEach(dx => {
        ctx.beginPath(); ctx.moveTo(x + dx, y - 18); ctx.lineTo(x + dx, y + 20); ctx.stroke();
    });
    [68, 92, 120].forEach(dx => {
        ctx.beginPath(); ctx.moveTo(x + dx, y - 18); ctx.lineTo(x + dx, y + 20); ctx.stroke();
    });
    // 中央ハル縦ライン
    ctx.beginPath(); ctx.moveTo(x, y - TOP + 5); ctx.lineTo(x, y + BOT - 5); ctx.stroke();
    // 中央ハル斜め
    ctx.beginPath(); ctx.moveTo(x - 18, y - TOP); ctx.lineTo(x - 52, y - TOP + 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 18, y - TOP); ctx.lineTo(x + 52, y - TOP + 20); ctx.stroke();

    // ─────────────────────────────────────────────────
    // L8: 赤いコア（判定・位置・サイズ変更なし）
    // ─────────────────────────────────────────────────
    ctx.shadowBlur  = 32; ctx.shadowColor = '#ff2222';
    ctx.fillStyle   = '#cc1111';
    ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle   = '#ff5555';
    ctx.beginPath(); ctx.arc(x, y,  9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle   = '#ffbbbb';
    ctx.beginPath(); ctx.arc(x, y,  4, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur  = 0;

    ctx.restore();
}


// ============================================================
// 6-H-2. 中ボス（Mid-Boss）関数群
// ============================================================

function spawnMidBoss() {
    // ── STAGE 2 中ボス「VOID HUNTER」──
    // 8の字軌道で飛び回り、狙い3WAYプラズマと8方向リングを交互に撃つ
    if (currentStage === 2) {
        midBoss = {
            x: canvas.width / 2, y: -90,
            width: 120, height: 76,
            speed: 1.0, targetY: 130,
            arrived: false,
            phase: 0,             // 8の字軌道の位相
            volley: 0,            // 攻撃パターン交互切替カウンタ
            s2: true,
            hp: 22, maxHp: 22,
            lastShotTime: Date.now() + 1800
        };
        return;
    }

    midBoss = {
        x: canvas.width / 2, y: -90,
        width: 110, height: 70,
        speed: 0.9, targetY: 120,
        arrived: false,
        vx: 1.2,               // 左右往復速度（到着後に使用）
        hp: MID_BOSS_HP, maxHp: MID_BOSS_HP,
        lastShotTime: Date.now() + 2000
    };
}

function updateMidBoss() {
    if (!midBoss) return;

    // 定位置まで降下
    if (!midBoss.arrived) {
        midBoss.y += midBoss.speed;
        if (midBoss.y >= midBoss.targetY) {
            midBoss.y       = midBoss.targetY;
            midBoss.arrived = true;
        }
    }

    // ── STAGE 2「VOID HUNTER」：8の字軌道 + 交互攻撃 ──
    if (midBoss.arrived && midBoss.s2) {
        midBoss.phase += 0.012;
        const cx = canvas.width / 2;
        midBoss.x = cx + Math.sin(midBoss.phase) * (canvas.width / 2 - midBoss.width / 2 - 20);
        midBoss.y = midBoss.targetY + Math.sin(midBoss.phase * 2) * 34;

        const now = Date.now();
        if (now - midBoss.lastShotTime >= 1800) {
            if (midBoss.volley % 2 === 0) {
                // 攻撃A：プレイヤー狙い3WAYプラズマ
                const dx   = player.x - midBoss.x;
                const dy   = player.y - midBoss.y;
                const base = Math.atan2(dy, dx);
                [-0.28, 0, 0.28].forEach(off => {
                    const a = base + off, spd = 2.9;
                    midBossBullets.push({
                        x: midBoss.x, y: midBoss.y + midBoss.height / 2,
                        width: 10, height: 10,
                        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
                        plasma: true
                    });
                });
            } else {
                // 攻撃B：8方向プラズマリング
                for (let i = 0; i < 8; i++) {
                    const a = (Math.PI * 2 / 8) * i + Math.PI / 8, spd = 2.2;
                    midBossBullets.push({
                        x: midBoss.x, y: midBoss.y,
                        width: 9, height: 9,
                        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
                        plasma: true
                    });
                }
            }
            midBoss.volley++;
            midBoss.lastShotTime = now;
        }
        return;
    }

    // 到着後：左右往復 + 3WAY弾発射
    if (midBoss.arrived) {
        // 左右移動
        midBoss.x += midBoss.vx;
        const margin = midBoss.width / 2 + 10;
        if (midBoss.x >= canvas.width - margin) {
            midBoss.x  = canvas.width - margin;
            midBoss.vx = -Math.abs(midBoss.vx); // 右端で折り返し
        } else if (midBoss.x <= margin) {
            midBoss.x  = margin;
            midBoss.vx =  Math.abs(midBoss.vx); // 左端で折り返し
        }

        // 3WAY弾を発射
        const now = Date.now();
        if (now - midBoss.lastShotTime >= MID_BOSS_SHOT_INTERVAL) {
            const base = { x: midBoss.x, y: midBoss.y + midBoss.height / 2, width: 8, height: 16, speed: 2.8 };
            midBossBullets.push({ ...base, vx: -1.2 }); // 左斜め
            midBossBullets.push({ ...base, vx:  0   }); // 真下
            midBossBullets.push({ ...base, vx:  1.2 }); // 右斜め
            midBoss.lastShotTime = now;
        }
    }
}

// STAGE 2 中ボス「VOID HUNTER」ビジュアル（マンタ型・紫／マゼンタ発光）
function drawMidBoss2() {
    const { x, y, width, height } = midBoss;
    const hw = width / 2, hh = height / 2;
    const t  = Date.now() * 0.004;
    ctx.save();

    // 残像グロー（機体の後方にぼんやり）
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#aa44ff';
    ctx.beginPath();
    ctx.ellipse(x, y - 10, hw * 0.9, hh * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // 左右の大翼（マンタ型シルエット）
    const wingGrad = ctx.createLinearGradient(x - hw, y, x + hw, y);
    wingGrad.addColorStop(0,   '#160828');
    wingGrad.addColorStop(0.5, '#2c1050');
    wingGrad.addColorStop(1,   '#160828');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(x, y - hh + 8);
    ctx.quadraticCurveTo(x - hw * 0.9, y - hh, x - hw, y + 6);
    ctx.quadraticCurveTo(x - hw * 0.5, y + hh * 0.5, x, y + hh);
    ctx.quadraticCurveTo(x + hw * 0.5, y + hh * 0.5, x + hw, y + 6);
    ctx.quadraticCurveTo(x + hw * 0.9, y - hh, x, y - hh + 8);
    ctx.closePath();
    ctx.fill();

    // 翼輪郭（マゼンタ発光）
    ctx.shadowBlur = 14; ctx.shadowColor = '#ff44cc';
    ctx.strokeStyle = '#cc44aa'; ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 翼の発光ライン
    ctx.strokeStyle = 'rgba(200, 100, 255, 0.4)'; ctx.lineWidth = 1;
    [-0.65, -0.35, 0.35, 0.65].forEach(f => {
        ctx.beginPath();
        ctx.moveTo(x + hw * f, y - 6);
        ctx.lineTo(x + hw * f * 0.55, y + hh * 0.55);
        ctx.stroke();
    });

    // 中央胴体
    const bodyGrad = ctx.createLinearGradient(x, y - hh, x, y + hh);
    bodyGrad.addColorStop(0, '#3c1868');
    bodyGrad.addColorStop(1, '#180830');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(x, y, 20, hh * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 8; ctx.shadowColor = '#aa44ff';
    ctx.strokeStyle = '#aa55ee'; ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // コア（脈動マゼンタ）
    const pr = 11 + Math.sin(t) * 2;
    ctx.shadowBlur = 24; ctx.shadowColor = '#ff44cc';
    ctx.fillStyle = '#cc2299';
    ctx.beginPath(); ctx.arc(x, y, pr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff99ee';
    ctx.beginPath(); ctx.arc(x, y, pr * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, pr * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
}

function drawMidBoss() {
    if (!midBoss) return;
    if (midBoss.s2) { drawMidBoss2(); return; }
    const { x, y, width, height } = midBoss;
    ctx.save();

    // ================================================================
    // 中ボスビジュアル：前進翼型スリム戦闘艦
    // ライトブルー＋エメラルドグリーン配色を維持
    // ================================================================
    const hw = width  / 2;  // 55
    const hh = height / 2;  // 35

    // ─────────────────────────────────────────────
    // L0: ツインエンジンナセル（後方・最奥）
    // ─────────────────────────────────────────────
    ctx.fillStyle = '#071c24';
    ctx.fillRect(x - 30, y - hh - 2, 18, 13);   // 左
    ctx.fillRect(x + 12, y - hh - 2, 18, 13);   // 右

    ctx.shadowBlur = 14; ctx.shadowColor = '#00ffcc';
    ctx.fillStyle  = '#009977';
    ctx.fillRect(x - 30, y - hh - 2, 18,  4);   // 左エンジン発光
    ctx.fillRect(x + 12, y - hh - 2, 18,  4);   // 右エンジン発光
    ctx.shadowBlur = 0;

    // ─────────────────────────────────────────────
    // L1: 前進翼（前方に向かって広がる左右翼）
    // ─────────────────────────────────────────────
    const wingGrad = ctx.createLinearGradient(x - hw, y, x + hw, y);
    wingGrad.addColorStop(0,   '#071c28');
    wingGrad.addColorStop(0.3, '#0e3444');
    wingGrad.addColorStop(0.5, '#124050');
    wingGrad.addColorStop(0.7, '#0e3444');
    wingGrad.addColorStop(1,   '#071c28');
    ctx.fillStyle = wingGrad;

    // 左翼
    ctx.beginPath();
    ctx.moveTo(x - 18,       y - 12);
    ctx.lineTo(x - hw,        y +  4);
    ctx.lineTo(x - hw + 10,   y + hh - 4);
    ctx.lineTo(x - 14,        y + hh - 12);
    ctx.closePath();
    ctx.fill();

    // 右翼（鏡像）
    ctx.beginPath();
    ctx.moveTo(x + 18,       y - 12);
    ctx.lineTo(x + hw,        y +  4);
    ctx.lineTo(x + hw - 10,   y + hh - 4);
    ctx.lineTo(x + 14,        y + hh - 12);
    ctx.closePath();
    ctx.fill();

    // 翼の縁取り（エメラルドグリーン発光）
    ctx.shadowBlur = 8; ctx.shadowColor = '#00ffcc';
    ctx.strokeStyle = '#00ccaa'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 12);
    ctx.lineTo(x - hw, y + 4);
    ctx.lineTo(x - hw + 10, y + hh - 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 18, y - 12);
    ctx.lineTo(x + hw, y + 4);
    ctx.lineTo(x + hw - 10, y + hh - 4);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 翼パネルライン
    ctx.strokeStyle = 'rgba(0, 200, 160, 0.28)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - 36, y - 4); ctx.lineTo(x - hw + 5, y + 8);  ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 36, y - 4); ctx.lineTo(x + hw - 5, y + 8);  ctx.stroke();

    // ─────────────────────────────────────────────
    // L2: メイン艦体（細長いライトブルー本体）
    // ─────────────────────────────────────────────
    const bodyGrad = ctx.createLinearGradient(x, y - hh, x, y + hh);
    bodyGrad.addColorStop(0,   '#0e3848');
    bodyGrad.addColorStop(0.35,'#185060');
    bodyGrad.addColorStop(0.7, '#103848');
    bodyGrad.addColorStop(1,   '#07202c');
    ctx.fillStyle = bodyGrad;

    ctx.beginPath();
    ctx.moveTo(x,       y - hh);           // 後部中央（上）
    ctx.lineTo(x + 20,  y - hh + 10);
    ctx.lineTo(x + 22,  y + 8);
    ctx.lineTo(x +  8,  y + hh);           // 前方右
    ctx.lineTo(x,       y + hh + 6);       // 鼻先
    ctx.lineTo(x -  8,  y + hh);           // 前方左
    ctx.lineTo(x - 22,  y + 8);
    ctx.lineTo(x - 20,  y - hh + 10);
    ctx.closePath();
    ctx.fill();

    // 艦体輪郭（シアン強め発光）
    ctx.shadowBlur  = 16; ctx.shadowColor = '#00ffcc';
    ctx.strokeStyle = '#00ccaa'; ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowBlur  = 0;

    // ─────────────────────────────────────────────
    // L3: 上部ブリッジ構造
    // ─────────────────────────────────────────────
    ctx.fillStyle = '#0c2c3c';
    ctx.fillRect(x - 10, y - hh,      20, 10);   // ブリッジ
    ctx.fillRect(x -  5, y - hh - 9,  10,  9);   // タワー

    ctx.strokeStyle = 'rgba(0, 204, 170, 0.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(x - 10, y - hh,     20, 10);
    ctx.strokeRect(x -  5, y - hh - 9, 10,  9);

    // ─────────────────────────────────────────────
    // L4: 艦体パネルライン
    // ─────────────────────────────────────────────
    ctx.strokeStyle = 'rgba(0, 200, 160, 0.22)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y - hh + 5); ctx.lineTo(x, y + hh + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 18, y - 4); ctx.lineTo(x + 18, y - 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 16, y + 12); ctx.lineTo(x + 16, y + 12); ctx.stroke();

    // ─────────────────────────────────────────────
    // L5: 中央コア（シアン・変更なし）
    // ─────────────────────────────────────────────
    ctx.shadowBlur  = 18; ctx.shadowColor = '#00ffcc';
    ctx.fillStyle   = '#009977';
    ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle   = '#aaffee';
    ctx.beginPath(); ctx.arc(x, y,  5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur  = 0;

    ctx.restore();
}

function updateMidBossBullets() {
    for (let i = midBossBullets.length - 1; i >= 0; i--) {
        const b = midBossBullets[i];
        b.x += b.vx || 0;
        // Stage2 プラズマは vx/vy 移動、Stage1 弾は従来の speed 直下
        b.y += b.vy !== undefined ? b.vy : b.speed;
        if (b.y > canvas.height + 20 || b.y < -30 || b.x < -20 || b.x > canvas.width + 20) {
            midBossBullets.splice(i, 1);
        }
    }
}

function drawMidBossBullets() {
    midBossBullets.forEach(b => {
        if (b.plasma) {
            // STAGE 2 プラズマオーブ（マゼンタ発光）
            ctx.save();
            ctx.shadowBlur  = 16;
            ctx.shadowColor = '#ff44dd';
            const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 8);
            g.addColorStop(0,   '#ffffff');
            g.addColorStop(0.4, '#ff99ee');
            g.addColorStop(1,   'rgba(200, 30, 160, 0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            return;
        }
        ctx.save();
        ctx.shadowBlur  = 10;
        ctx.shadowColor = '#00ffcc';
        ctx.fillStyle   = '#00ccaa';
        ctx.fillRect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height);
        ctx.fillStyle = '#aaffee';
        ctx.fillRect(b.x - 2, b.y - b.height / 2, 4, b.height);
        ctx.restore();
    });
}


// ============================================================
// 6-I. BOSS WARNING 表示
// ============================================================

function drawBossWarning(now) {
    // フェーズに応じてテキストと色を変える
    const isFinal  = gamePhase === 'bossWarning';
    const label    = isFinal ? 'FINAL BOSS WARNING' : 'BOSS WARNING';
    // Stage2 の中ボスWARNINGは紫（ステージテーマに合わせる）
    const color    = isFinal ? '#ff2222' : (currentStage === 2 ? '#cc66ff' : '#00ddaa');
    const halfSpan = isFinal ? 300 : 200;

    // 背景オーバーレイ
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 点滅（300ms周期）
    if (Math.floor(now / 300) % 2 === 0) {
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;

        ctx.save();
        ctx.shadowBlur  = 30;
        ctx.shadowColor = color;
        ctx.fillStyle   = color;
        ctx.font        = isFinal ? 'bold 44px monospace' : 'bold 56px monospace';
        ctx.textAlign   = 'center';
        ctx.fillText(label, cx, cy);

        ctx.strokeStyle = color;
        ctx.lineWidth   = 2;
        ctx.beginPath(); ctx.moveTo(cx - halfSpan, cy - 60); ctx.lineTo(cx + halfSpan, cy - 60); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - halfSpan, cy + 24); ctx.lineTo(cx + halfSpan, cy + 24); ctx.stroke();

        ctx.restore();
        ctx.textAlign = 'left';
    }
}


// ============================================================
// 6-J. ボス弾の更新・描画
// ============================================================

function updateBossBullets() {
    for (let i = bossBullets.length - 1; i >= 0; i--) {
        const b = bossBullets[i];
        // vx/vy がある場合は扇状弾、なければ旧来の直下弾（互換性）
        if (b.vx !== undefined) {
            b.x += b.vx;
            b.y += b.vy;
        } else {
            b.y += b.speed;
        }
        if (b.y > canvas.height + 30 || b.y < -30 || b.x < -30 || b.x > canvas.width + 30) {
            bossBullets.splice(i, 1);
        }
    }
}

function drawBossBullets() {
    bossBullets.forEach(b => {
        if (b.plasma) {
            // STAGE 2 プラズマオーブ（マゼンタ発光・大玉）
            ctx.save();
            ctx.shadowBlur  = 18;
            ctx.shadowColor = '#ff44dd';
            const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 8);
            g.addColorStop(0,   '#ffffff');
            g.addColorStop(0.4, '#ff88ee');
            g.addColorStop(1,   'rgba(220, 30, 180, 0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            return;
        }
        ctx.save();
        ctx.shadowBlur  = 16;
        ctx.shadowColor = '#ff0000';

        // 弾本体（濃い赤）
        ctx.fillStyle = '#cc0000';
        ctx.fillRect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height);

        // 中心の明るいコア
        ctx.fillStyle = '#ff8888';
        ctx.fillRect(b.x - 2.5, b.y - b.height / 2, 5, b.height);

        ctx.restore();
    });
}


// ============================================================
// 6-G. 当たり判定（ビーム vs 敵）
// ============================================================
// 矩形同士の重なりチェック（AABB）
// AとBの四角形が重なっているかどうかを返す
function isHit(ax, ay, aw, ah, bx, by, bw, bh) {
    return (
        ax - aw / 2 < bx + bw / 2 &&
        ax + aw / 2 > bx - bw / 2 &&
        ay - ah / 2 < by + bh / 2 &&
        ay + ah / 2 > by - bh / 2
    );
}

function checkCollisions() {
    const now = Date.now();

    // --- ビーム vs 敵 ---
    for (let bi = beams.length - 1; bi >= 0; bi--) {
        const b = beams[bi];
        let beamConsumed = false;

        for (let ei = enemies.length - 1; ei >= 0; ei--) {
            const e = enemies[ei];
            if (isHit(b.x, b.y, b.width, b.height, e.x, e.y, e.width, e.height)) {
                score += currentStage === 2 ? 150 : SCORE_PER_KILL;  // Stage2 は1.5倍
                AudioManager.playSE('enemyDestroy');
                createExplosion(e.x, e.y, e.s2 ? S2_EXPLOSION_COLORS : undefined);
                if (Math.random() < ITEM_DROP_CHANCE) {
                    items.push({ x: e.x, y: e.y, radius: 10, speed: 1.2, pulse: 0 });
                }
                enemies.splice(ei, 1);

                // 撃破カウント加算とフェーズ遷移
                if (gamePhase === 'stage') {
                    killCount++;
                    if (killCount >= BOSS_TRIGGER_KILLS) {
                        // Wave 1 完了 → 中ボスへ
                        gamePhase               = 'midBossWarning';
                        midBossWarningStartTime = Date.now();
                        AudioManager.playBGM('boss');
                        enemies.length      = 0;
                        enemyBullets.length = 0;
                        if (!b.laser && !b.special) beams.splice(bi, 1);
                        break;
                    }
                } else if (gamePhase === 'stage2') {
                    killCount2++;
                    if (killCount2 >= WAVE2_TRIGGER_KILLS) {
                        // Wave 2 完了 → 最終ボスへ
                        gamePhase            = 'bossWarning';
                        bossWarningStartTime = Date.now();
                        AudioManager.playBGM('boss');
                        enemies.length      = 0;
                        enemyBullets.length = 0;
                        if (!b.laser && !b.special) beams.splice(bi, 1);
                        break;
                    }
                }

                // レーザー・SPECIALは貫通（ビームを消さない）、それ以外は消す
                if (!b.laser && !b.special) {
                    beams.splice(bi, 1);
                    beamConsumed = true;
                    break;
                }
                // レーザー・SPECIALはそのまま継続（次の敵にも当たれる）
            }
        }
    }

    // --- ビーム vs ボスコア ---
    // boss.arrived が true（定位置到着済み）のときだけ判定
    // ビームはボス本体を貫通し、コアに命中した時だけダメージ
    if (boss && gamePhase === 'boss' && boss.arrived) {
        // コアの半径（描画は16px、判定は少し小さく14px）
        const CORE_RADIUS = 14;

        for (let bi = beams.length - 1; bi >= 0; bi--) {
            const b = beams[bi];

            // コア（円）に命中したかチェック（矩形 vs 円）
            const bLeft   = b.x - b.width  / 2;
            const bRight  = b.x + b.width  / 2;
            const bTop    = b.y - b.height / 2;
            const bBottom = b.y + b.height / 2;
            // ビーム矩形内でコア中心に最も近い点を求める
            const nearX = Math.max(bLeft, Math.min(boss.x, bRight));
            const nearY = Math.max(bTop,  Math.min(boss.y, bBottom));
            const dist  = Math.sqrt((boss.x - nearX) ** 2 + (boss.y - nearY) ** 2);

            if (dist < CORE_RADIUS) {
                // コアへの命中！ビームを消してダメージ＋エフェクト
                beams.splice(bi, 1);
                // SPECIALは4倍、LEVEL3レーザーは2倍、通常は1
                boss.hp -= b.special ? 4 : b.laser ? 2 : 1;
                AudioManager.playSE('bossHit');
                createExplosion(b.x, b.y);
                // SPECIALボーナス（最終ボス戦1回限り）
                if (b.special && !bossSpecialBonusAdded) {
                    score += 2000;
                    bossSpecialBonusAdded = true;
                    specialBonusText = 'SPECIAL BONUS +2000';
                    specialBonusTime = Date.now();
                }
                if (boss.hp <= 0) {
                    createBigExplosion(boss.x, boss.y, boss.width, boss.height,
                                       boss.s2 ? S2_EXPLOSION_COLORS : undefined);
                    boss             = null;
                    bossDefeated     = true;
                    bossDefeatedTime = Date.now();
                    AudioManager.playSE('finalbossDestroy');
                    bossBonusAdded   = false;  // ボーナス表示後に加算
                    enemies.length      = 0;
                    enemyBullets.length = 0;
                    bossBullets.length  = 0;
                }
                break;
            }
            // コア外（ボス本体のみ）→ ビームはそのまま貫通、ダメージなし
        }
    }

    // --- ビーム vs 中ボス（到着後・全身が当たり判定）---
    if (midBoss && gamePhase === 'midBoss' && midBoss.arrived) {
        for (let bi = beams.length - 1; bi >= 0; bi--) {
            const b = beams[bi];
            if (isHit(b.x, b.y, b.width, b.height, midBoss.x, midBoss.y, midBoss.width, midBoss.height)) {
                beams.splice(bi, 1);
                midBoss.hp -= b.special ? 4 : b.laser ? 2 : 1;
                AudioManager.playSE('bossHit');
                createExplosion(b.x, b.y);
                // SPECIALボーナス（中ボス戦1回限り）
                if (b.special && !midBossSpecialBonusAdded) {
                    score += 1000;
                    midBossSpecialBonusAdded = true;
                    specialBonusText = 'SPECIAL BONUS +1000';
                    specialBonusTime = Date.now();
                }
                if (midBoss.hp <= 0) {
                    createBigExplosion(midBoss.x, midBoss.y, midBoss.width, midBoss.height,
                                       midBoss.s2 ? S2_EXPLOSION_COLORS : undefined);
                    midBoss               = null;
                    midBossBullets.length = 0;
                    enemies.length        = 0;
                    enemyBullets.length   = 0;
                    midBossDefeated       = true;   // ボーナス表示開始
                    midBossDefeatedTime   = Date.now();
                    AudioManager.playSE('midbossDestroy');
                    midBossBonusAdded     = false;
                    // gamePhase = 'stage2' はボーナス表示後に遅延実行
                }
                break;
            }
        }
    }

    // --- プレイヤー vs アイテム（無敵中でも取得可能）---
    for (let ii = items.length - 1; ii >= 0; ii--) {
        const item = items[ii];
        // 円形の距離チェックで取得判定
        const dx = player.x - item.x;
        const dy = player.y - item.y;
        if (Math.sqrt(dx * dx + dy * dy) < player.width / 2 + item.radius) {
            items.splice(ii, 1);
            score += 300; // アイテム取得ボーナス
            if (powerLevel < MAX_POWER_LEVEL) powerLevel++;
            AudioManager.playSE('powerup');
            createPickupEffect(player.x, player.y);
        }
    }

    // --- プレイヤー vs 敵・敵弾（無敵時間中はスキップ）---
    if (now < invincibleUntil) return;

    // プレイヤー vs 敵機本体
    for (let ei = enemies.length - 1; ei >= 0; ei--) {
        const e = enemies[ei];
        if (isHit(player.x, player.y, player.width, player.height, e.x, e.y, e.width, e.height)) {
            createExplosion(e.x, e.y);
            enemies.splice(ei, 1);
            lives--;
            if (powerLevel > 1) powerLevel--;
            invincibleUntil = now + INVINCIBLE_DURATION;
            AudioManager.playSE('playerDamage');
            if (lives <= 0) { lives = 0; gameOver = true; }
        }
    }

    // プレイヤー vs 雑魚敵弾
    for (let bi = enemyBullets.length - 1; bi >= 0; bi--) {
        const b = enemyBullets[bi];
        if (isHit(player.x, player.y, player.width, player.height, b.x, b.y, b.width, b.height)) {
            enemyBullets.splice(bi, 1);
            lives--;
            if (powerLevel > 1) powerLevel--;
            invincibleUntil = now + INVINCIBLE_DURATION;
            AudioManager.playSE('playerDamage');
            if (lives <= 0) { lives = 0; gameOver = true; }
        }
    }

    // プレイヤー vs ボス弾
    for (let bi = bossBullets.length - 1; bi >= 0; bi--) {
        const b = bossBullets[bi];
        if (isHit(player.x, player.y, player.width, player.height, b.x, b.y, b.width, b.height)) {
            bossBullets.splice(bi, 1);
            lives--;
            if (powerLevel > 1) powerLevel--;
            invincibleUntil = now + INVINCIBLE_DURATION;
            AudioManager.playSE('playerDamage');
            if (lives <= 0) { lives = 0; gameOver = true; }
        }
    }

    // プレイヤー vs ボス本体（戦闘開始後のみ・複数矩形判定）
    if (boss && gamePhase === 'boss' && boss.arrived) {
        if (bossBodyHit(player.x, player.y, player.width, player.height)) {
            lives--;
            if (powerLevel > 1) powerLevel--;
            invincibleUntil = now + INVINCIBLE_DURATION;
            AudioManager.playSE('playerDamage');
            if (lives <= 0) { lives = 0; gameOver = true; }
        }
    }

    // プレイヤー vs 中ボス本体
    if (midBoss && gamePhase === 'midBoss' && midBoss.arrived) {
        if (isHit(player.x, player.y, player.width, player.height, midBoss.x, midBoss.y, midBoss.width, midBoss.height)) {
            lives--;
            if (powerLevel > 1) powerLevel--;
            invincibleUntil = now + INVINCIBLE_DURATION;
            AudioManager.playSE('playerDamage');
            if (lives <= 0) { lives = 0; gameOver = true; }
        }
    }

    // プレイヤー vs 中ボス弾
    for (let bi = midBossBullets.length - 1; bi >= 0; bi--) {
        const b = midBossBullets[bi];
        if (isHit(player.x, player.y, player.width, player.height, b.x, b.y, b.width, b.height)) {
            midBossBullets.splice(bi, 1);
            lives--;
            if (powerLevel > 1) powerLevel--;
            invincibleUntil = now + INVINCIBLE_DURATION;
            AudioManager.playSE('playerDamage');
            if (lives <= 0) { lives = 0; gameOver = true; }
        }
    }
}

// ボス本体の複数矩形接触判定
// ボスは五角形（下向き矢印型）のため、3つの矩形で形状を近似する
//   ① 中央本体: 縦長（全高・幅2/3）
//   ② 左ウイング: 横に張り出した左翼部分
//   ③ 右ウイング: 右翼部分（左と対称）
function bossBodyHit(px, py, pw, ph) {
    if (!boss) return false;
    const { x, y, width, height } = boss;

    // ① 中央本体（x-53〜x+53、y-50〜y+50）
    if (isHit(px, py, pw, ph, x, y, width * 2 / 3, height)) return true;

    // ② 左ウイング（x-80〜x-53、y-37〜y-12 あたり）
    if (isHit(px, py, pw, ph, x - width * 5 / 12, y - height / 4, width / 6, height / 4)) return true;

    // ③ 右ウイング（左と対称）
    if (isHit(px, py, pw, ph, x + width * 5 / 12, y - height / 4, width / 6, height / 4)) return true;

    return false;
}


// ============================================================
// 6-E. UI（画面上の情報表示）
// ============================================================

// ボス撃破ボーナステキストのオーバーレイ
function drawBossBonus() {
    const now = Date.now();
    let label = null, amount = null, elapsed = 0, duration = 0;

    if (midBossDefeated) {
        label    = 'BONUS';
        amount   = currentStage === 2 ? '+1500' : '+1000';
        elapsed  = now - midBossDefeatedTime;
        duration = MID_BOSS_BONUS_DURATION;
    } else if (bossDefeated && !bossBonusAdded) {
        label    = 'FINAL BOSS BONUS';
        amount   = currentStage === 2 ? '+3000' : '+2000';
        elapsed  = now - bossDefeatedTime;
        duration = FINAL_BOSS_BONUS_DURATION;
    }
    if (!label) return;

    // 後半30%でフェードアウト
    const fadeFrom = duration * 0.7;
    let alpha = elapsed > fadeFrom
        ? 1 - (elapsed - fadeFrom) / (duration - fadeFrom)
        : 1;
    alpha = Math.max(0, Math.min(1, alpha));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign   = 'center';

    // ラベル行
    ctx.shadowBlur  = 22;
    ctx.shadowColor = '#ffcc00';
    ctx.fillStyle   = '#ffe066';
    ctx.font        = 'bold 30px monospace';
    ctx.fillText(label, canvas.width / 2, canvas.height / 2 - 14);

    // ポイント行
    ctx.shadowBlur  = 20;
    ctx.shadowColor = '#ff8800';
    ctx.fillStyle   = '#ffaa22';
    ctx.font        = 'bold 48px monospace';
    ctx.fillText(amount, canvas.width / 2, canvas.height / 2 + 38);

    ctx.restore();
}

// SPECIALボーナステキスト表示
function drawSpecialBonus() {
    if (!specialBonusText || specialBonusTime === 0) return;
    const el = Date.now() - specialBonusTime;
    if (el > SPECIAL_BONUS_DURATION) return;

    // 後半30%でフェードアウト
    const fadeFrom = SPECIAL_BONUS_DURATION * 0.7;
    let alpha = el > fadeFrom
        ? 1 - (el - fadeFrom) / (SPECIAL_BONUS_DURATION - fadeFrom)
        : 1;
    alpha = Math.max(0, Math.min(1, alpha));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign   = 'center';
    ctx.font        = 'bold 20px monospace';
    ctx.shadowColor = '#00ffcc';
    ctx.shadowBlur  = 14;
    ctx.fillStyle   = '#66ffdd';
    // 画面上部（HPバーの下あたり）に小さく表示
    ctx.fillText(specialBonusText, canvas.width / 2, 52);
    ctx.restore();
}

function drawUI() {
    // タイトル
    ctx.fillStyle = '#00e5ff';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('SPACE RESCUE', 14, 34);

    // スコア表示
    ctx.fillStyle = 'rgba(150, 200, 255, 0.7)';
    ctx.font = '13px monospace';
    ctx.fillText('SCORE', 14, 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(score.toLocaleString(), 14, 80);

    // ライフ表示
    ctx.fillStyle = 'rgba(150, 200, 255, 0.7)';
    ctx.font = '13px monospace';
    ctx.fillText('LIFE', 14, 108);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('× ' + lives, 14, 130);

    // パワーレベル表示
    ctx.fillStyle = 'rgba(150, 200, 255, 0.7)';
    ctx.font = '13px monospace';
    ctx.fillText('POWER LEVEL', 14, 158);
    // LEVEL 3: 青く光らせて「3 MAX」表示、LEVEL 2: 水色、LEVEL 1: 白
    if (powerLevel >= 3) {
        ctx.save();
        ctx.shadowBlur  = 14;
        ctx.shadowColor = '#0088ff';
        ctx.fillStyle   = '#44aaff';
        ctx.font        = 'bold 20px monospace';
        ctx.fillText('3  MAX', 14, 180);
        ctx.restore();
    } else {
        ctx.fillStyle = powerLevel >= 2 ? '#44aaff' : '#ffffff';
        ctx.font = 'bold 20px monospace';
        ctx.fillText(powerLevel, 14, 180);
    }

    // 無敵時間中は機体を点滅させる（点滅表示の合図）
    if (Date.now() < invincibleUntil && Math.floor(Date.now() / 100) % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 100, 100, 0.4)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // STAGE 表示（右上）
    ctx.fillStyle = 'rgba(150, 200, 255, 0.7)';
    ctx.font      = '13px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('STAGE', canvas.width - 14, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font      = 'bold 28px monospace';
    ctx.fillText(String(currentStage), canvas.width - 14, 62);
    ctx.textAlign = 'left';

    // 中ボス HP バー
    if (midBoss && gamePhase === 'midBoss' && midBoss.arrived) {
        const barW  = 260;
        const barH  = 14;
        const barX  = canvas.width / 2 - barW / 2;
        const barY  = 14;
        const ratio = Math.max(0, midBoss.hp / midBoss.maxHp);

        ctx.fillStyle = 'rgba(0, 220, 180, 0.8)';
        ctx.font      = '13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('MID BOSS HP', canvas.width / 2, barY - 2);
        ctx.textAlign = 'left';

        ctx.fillStyle = '#112222';
        ctx.fillRect(barX, barY + 4, barW, barH);

        const hpColor = ratio > 0.5 ? '#00ffcc' : ratio > 0.25 ? '#ffcc00' : '#ff3333';
        ctx.fillStyle = hpColor;
        ctx.fillRect(barX, barY + 4, barW * ratio, barH);

        ctx.strokeStyle = 'rgba(0, 200, 160, 0.5)';
        ctx.lineWidth   = 1;
        ctx.strokeRect(barX, barY + 4, barW, barH);
    }

    // BOSS HP バー（最終ボスが定位置到着後のみ表示）
    if (boss && gamePhase === 'boss' && boss.arrived) {
        const barW   = 300;
        const barH   = 16;
        const barX   = canvas.width / 2 - barW / 2;
        const barY   = 14;
        const ratio  = Math.max(0, boss.hp / boss.maxHp);

        ctx.fillStyle = 'rgba(150, 200, 255, 0.7)';
        ctx.font      = '13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('FINAL BOSS HP', canvas.width / 2, barY - 2);
        ctx.textAlign = 'left';

        ctx.fillStyle = '#222233';
        ctx.fillRect(barX, barY + 4, barW, barH);

        const hpColor = ratio > 0.5 ? '#44ff44' : ratio > 0.25 ? '#ffcc00' : '#ff3333';
        ctx.fillStyle = hpColor;
        ctx.fillRect(barX, barY + 4, barW * ratio, barH);

        ctx.strokeStyle = 'rgba(200, 220, 255, 0.5)';
        ctx.lineWidth   = 1;
        ctx.strokeRect(barX, barY + 4, barW, barH);
    }

    // 操作説明（画面下）
    ctx.fillStyle = 'rgba(150, 200, 255, 0.6)';
    ctx.font = '13px monospace';
    ctx.fillText('← → ↑ ↓ : Move    SPACE : Fire', 12, canvas.height - 12);

    // SPECIAL READY 表示（LEVEL 4 のみ・右下・発光点滅）
    if (powerLevel >= 4) {
        const t = Date.now() * 0.003;
        const alpha = 0.75 + Math.sin(t) * 0.25;
        ctx.save();
        ctx.textAlign   = 'right';
        ctx.shadowBlur  = 20;
        ctx.shadowColor = '#00ddff';
        ctx.fillStyle   = `rgba(100, 230, 255, ${alpha})`;
        ctx.font        = 'bold 18px monospace';
        ctx.fillText('✦ SPECIAL READY', canvas.width - 14, canvas.height - 32);
        ctx.font        = '14px monospace';
        ctx.fillStyle   = `rgba(160, 240, 255, ${alpha * 0.85})`;
        ctx.fillText('[ X ] to Fire', canvas.width - 14, canvas.height - 14);
        ctx.restore();
    }

    // STAGE CLEAR 画面（エンディング中は gameLoop 側で処理するためスキップ）
    if (stageClear && gameState !== 'ending') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.shadowBlur  = 30;
        ctx.shadowColor = '#44aaff';
        ctx.fillStyle   = '#44ccff';
        ctx.font        = 'bold 60px monospace';
        ctx.textAlign   = 'center';
        ctx.fillText('STAGE CLEAR', canvas.width / 2, canvas.height / 2 - 20);
        ctx.restore();

        ctx.fillStyle = '#ffffff';
        ctx.font      = '24px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SCORE  ' + score.toLocaleString(), canvas.width / 2, canvas.height / 2 + 36);

        ctx.fillStyle = 'rgba(180, 220, 255, 0.75)';
        ctx.font      = '16px monospace';
        ctx.fillText('ENTER : Title   R : Restart', canvas.width / 2, canvas.height / 2 + 76);
        ctx.textAlign = 'left';
    }

    // ゲームオーバー画面（段階フェーズ演出）
    if (gameOver) {
        // 開始時刻を初回フレームで記録（BGM/SE は1回だけ）
        if (gameOverTime === 0) {
            gameOverTime = Date.now();
            AudioManager.playBGM('gameover');
            AudioManager.playSE('gameover');
        }
        const el = Date.now() - gameOverTime;
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;

        // ── フェーズ1: 暗いオーバーレイ（0〜600ms でフェードイン）
        const overlayAlpha = Math.min(0.72, (el / 600) * 0.72);
        ctx.fillStyle = `rgba(0, 0, 0, ${overlayAlpha})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.textAlign = 'center';

        // ── フェーズ2: GAME OVER（600〜1400ms でフェードイン）
        if (el >= 600) {
            const a = Math.min(1, (el - 600) / 800);
            ctx.globalAlpha = a;
            ctx.font = 'bold 72px monospace';
            // 赤いグロー
            ctx.shadowColor = '#ff2222';
            ctx.shadowBlur  = 24;
            ctx.fillStyle   = '#ff3333';
            ctx.fillText('GAME OVER', cx, cy - 60);
            ctx.shadowBlur  = 0;
        }

        // ── フェーズ3: FINAL SCORE（1400〜2200ms でフェードイン）
        if (el >= 1400) {
            const a = Math.min(1, (el - 1400) / 800);
            ctx.globalAlpha = a;
            ctx.font        = 'bold 20px monospace';
            ctx.fillStyle   = '#aaaaaa';
            ctx.fillText('FINAL SCORE', cx, cy + 10);
            ctx.font        = 'bold 40px monospace';
            ctx.fillStyle   = '#ffffff';
            ctx.fillText(score.toLocaleString(), cx, cy + 58);
        }

        // ── フェーズ4: PRESS ENTER TO TITLE（2200ms〜、点滅）
        if (el >= 2200) {
            const t     = Date.now() * 0.002;
            const blink = 0.55 + Math.sin(t) * 0.45;
            ctx.globalAlpha = blink;
            ctx.font        = '16px monospace';
            ctx.fillStyle   = '#ffcccc';
            ctx.fillText('PRESS ENTER TO TITLE', cx, cy + 116);
        }

        ctx.restore();
    }
}


// ============================================================
// 7. リスタート処理
// ============================================================
function restartGame() {
    // --- スコア・状態リセット ---
    score            = 0;
    lives            = 3;
    gameOver         = false;
    gameOverTime     = 0;
    stageClear       = false;
    paused           = false;
    powerLevel       = 1;
    invincibleUntil  = 0;
    lastShotTime     = 0;

    // --- ステージ・フェーズ・ボス関連リセット ---
    currentStage            = 1;
    stageTransitionStart    = 0;
    warpFactor              = 1;
    gamePhase               = 'stage';
    killCount               = 0;
    killCount2              = 0;
    midBossWarningStartTime = 0;
    bossWarningStartTime    = 0;
    midBoss                 = null;
    boss                    = null;
    bossDefeated            = false;
    bossDefeatedTime        = 0;
    bossBonusAdded          = false;
    midBossDefeated         = false;
    midBossDefeatedTime     = 0;
    midBossBonusAdded           = false;
    midBossSpecialBonusAdded    = false;
    bossSpecialBonusAdded       = false;
    specialBonusText            = '';
    specialBonusTime            = 0;
    endingStartTime             = 0;

    // --- 敵スポーンタイマーリセット ---
    lastEnemySpawnTime = 0;

    // --- プレイヤー位置リセット ---
    player.x = canvas.width  / 2;
    player.y = canvas.height - 100;

    // --- すべての配列を空に ---
    beams.length          = 0;
    enemies.length        = 0;
    enemyBullets.length   = 0;
    midBossBullets.length = 0;
    bossBullets.length    = 0;
    items.length          = 0;
    explosions.length     = 0;
    pickupEffects.length  = 0;
}

// タイトル画面からゲームを開始する（restartGame + playing状態へ移行）
function startGame() {
    restartGame();
    gameState = 'playing';
    AudioManager.playBGM('game');
}


// ============================================================
// 8. タイトル画面 / HOW TO PLAY 描画
// ============================================================

function drawTitleScreen() {
    const cx = canvas.width  / 2;
    const cy = canvas.height / 2;

    if (titleBgLoaded) {
        // title_bg.png が読み込めた場合はそのまま背景として使用
        ctx.drawImage(titleBgImage, 0, 0, canvas.width, canvas.height);
    } else {
        // フォールバック：キャンバスで宇宙空間を描画
        ctx.fillStyle = '#00000e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // ネビュラグロー（青紫）
        const nb1 = ctx.createRadialGradient(cx, cy - 80, 0, cx, cy - 80, 320);
        nb1.addColorStop(0,   'rgba(40, 80, 220, 0.38)');
        nb1.addColorStop(0.5, 'rgba(20, 30, 140, 0.20)');
        nb1.addColorStop(1,   'rgba(0,  0,  0,  0)');
        ctx.fillStyle = nb1;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const nb2 = ctx.createRadialGradient(cx - 60, cy - 40, 0, cx - 60, cy - 40, 180);
        nb2.addColorStop(0,   'rgba(80, 20, 180, 0.22)');
        nb2.addColorStop(1,   'rgba(0,  0,  0,  0)');
        ctx.fillStyle = nb2;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // SPACE RESCUE ロゴ
        ctx.save();
        ctx.textAlign = 'center';

        // 外側グロー
        ctx.shadowBlur  = 50;
        ctx.shadowColor = '#4488ff';

        // SPACE
        const gSpace = ctx.createLinearGradient(cx, cy - 145, cx, cy - 80);
        gSpace.addColorStop(0,   '#ffffff');
        gSpace.addColorStop(0.45,'#c8deff');
        gSpace.addColorStop(1,   '#6699cc');
        ctx.fillStyle = gSpace;
        ctx.font      = 'bold 82px monospace';
        ctx.fillText('SPACE', cx, cy - 82);

        // RESCUE
        const gResc = ctx.createLinearGradient(cx, cy - 72, cx, cy - 10);
        gResc.addColorStop(0,   '#ffffff');
        gResc.addColorStop(0.45,'#c8deff');
        gResc.addColorStop(1,   '#5588bb');
        ctx.fillStyle = gResc;
        ctx.font      = 'bold 82px monospace';
        ctx.fillText('RESCUE', cx, cy - 12);
        ctx.shadowBlur = 0;

        // 装飾ライン（ロゴ下）
        const lineGrad = ctx.createLinearGradient(cx - 200, 0, cx + 200, 0);
        lineGrad.addColorStop(0,   'rgba(80, 140, 255, 0)');
        lineGrad.addColorStop(0.5, 'rgba(80, 140, 255, 0.7)');
        lineGrad.addColorStop(1,   'rgba(80, 140, 255, 0)');
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth   = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - 200, cy + 8);
        ctx.lineTo(cx + 200, cy + 8);
        ctx.stroke();

        ctx.restore();
    }

    // ── メニュー項目（画像使用時も canvas で重ねて描画）──
    ctx.save();
    ctx.textAlign = 'center';

    // PRESS ENTER TO START
    ctx.shadowBlur  = 16;
    ctx.shadowColor = '#66aaff';
    ctx.fillStyle   = '#ddeeff';
    ctx.font        = 'bold 24px monospace';
    ctx.fillText('▶  PRESS ENTER TO START', cx, cy + 70);

    // HOW TO PLAY
    ctx.shadowBlur  = 8;
    ctx.shadowColor = '#4477cc';
    ctx.fillStyle   = 'rgba(180, 210, 255, 0.80)';
    ctx.font        = '22px monospace';
    ctx.fillText('▶  HOW TO PLAY  [ H ]', cx, cy + 112);

    ctx.restore();
}

function drawHowToPlayScreen() {
    const cx = canvas.width  / 2;
    const cy = canvas.height / 2;

    // 半透明オーバーレイ
    ctx.fillStyle = 'rgba(0, 3, 18, 0.88)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.textAlign = 'center';

    // タイトル
    ctx.shadowBlur  = 22;
    ctx.shadowColor = '#4488ff';
    ctx.fillStyle   = '#88bbff';
    ctx.font        = 'bold 32px monospace';
    ctx.fillText('HOW  TO  PLAY', cx, cy - 120);
    ctx.shadowBlur  = 0;

    // 区切り線
    const lg = ctx.createLinearGradient(cx - 200, 0, cx + 200, 0);
    lg.addColorStop(0,   'rgba(80, 130, 220, 0)');
    lg.addColorStop(0.5, 'rgba(80, 130, 220, 0.55)');
    lg.addColorStop(1,   'rgba(80, 130, 220, 0)');
    ctx.strokeStyle = lg;
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 200, cy - 100);
    ctx.lineTo(cx + 200, cy - 100);
    ctx.stroke();

    // 操作説明テーブル
    const rows = [
        ['← → ↑ ↓',  'Move'],
        ['SPACE',      'Shoot'],
        ['X',          'SPECIAL (LEVEL 4)'],
        ['P',          'Pause / Resume'],
    ];
    ctx.font = '19px monospace';
    rows.forEach(([key, desc], i) => {
        const ry = cy - 62 + i * 34;
        ctx.fillStyle = '#88bbff';
        ctx.textAlign = 'right';
        ctx.fillText(key, cx - 14, ry);
        ctx.fillStyle = '#ddeeff';
        ctx.textAlign = 'left';
        ctx.fillText(' :  ' + desc, cx - 10, ry);
    });

    // ヒント
    const tips = [
        'Collect Power Items to level up your weapon.',
        'LEVEL 4 unlocks SPECIAL attack.',
        'Clear 2 stages to complete the mission!',
    ];
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(160, 200, 255, 0.75)';
    ctx.font      = '16px monospace';
    tips.forEach((t, i) => ctx.fillText(t, cx, cy + 62 + i * 28));

    // ESC で戻る
    ctx.fillStyle = 'rgba(130, 170, 255, 0.60)';
    ctx.font      = '15px monospace';
    ctx.fillText('Press ESC to Return to Title', cx, cy + 152);

    ctx.restore();
}


// ============================================================
// 8-A-2. ステージ遷移（STAGE 1 CLEAR → ワープ → STAGE 2）
// ============================================================

// Stage2 の開始処理：カウンタ・ボス・弾をリセットして wave1 から再開
function beginStage2() {
    currentStage = 2;
    gamePhase    = 'stage';
    warpFactor   = 1;

    // カウンタ・ボス関連をステージ2用にリセット
    killCount  = 0;
    killCount2 = 0;
    midBoss = null;
    boss    = null;
    bossDefeated     = false;
    bossDefeatedTime = 0;
    bossBonusAdded   = false;
    midBossDefeated      = false;
    midBossDefeatedTime  = 0;
    midBossBonusAdded    = false;
    midBossSpecialBonusAdded = false;   // Stage2 でも SPECIAL ボーナス獲得可能に
    bossSpecialBonusAdded    = false;
    midBossWarningStartTime  = 0;
    bossWarningStartTime     = 0;

    // 画面上の弾・敵をクリア（アイテム・爆発はそのまま残す）
    enemies.length        = 0;
    enemyBullets.length   = 0;
    midBossBullets.length = 0;
    bossBullets.length    = 0;

    lastEnemySpawnTime = Date.now() + 500;   // 開始直後に少し間を置く
    AudioManager.playBGM('game');
}

// 遷移演出のオーバーレイテキスト描画
function drawStageTransition(now) {
    const el = now - stageTransitionStart;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    ctx.save();
    ctx.textAlign = 'center';

    // ── STAGE 1 CLEAR（0〜2400ms・金色）──
    if (el < 2400) {
        let a = Math.min(1, el / 400);
        if (el > 1900) a *= Math.max(0, 1 - (el - 1900) / 500);
        ctx.globalAlpha = a;
        ctx.shadowBlur  = 30;
        ctx.shadowColor = '#ffcc00';
        ctx.fillStyle   = '#ffe066';
        ctx.font        = 'bold 54px monospace';
        ctx.fillText('STAGE 1 CLEAR', cx, cy - 30);
        ctx.shadowBlur = 0;
        ctx.fillStyle  = 'rgba(220, 235, 255, 0.9)';
        ctx.font       = '20px monospace';
        ctx.fillText('SCORE  ' + score.toLocaleString(), cx, cy + 18);
    }

    // ── STAGE 2 タイトル（2600ms〜・紫）──
    if (el >= 2600) {
        const a = Math.min(1, (el - 2600) / 500);
        ctx.globalAlpha = a;
        ctx.shadowBlur  = 40;
        ctx.shadowColor = '#aa44ff';
        ctx.fillStyle   = '#d8b0ff';
        ctx.font        = 'bold 64px monospace';
        ctx.fillText('STAGE 2', cx, cy - 28);
        ctx.shadowBlur  = 16;
        ctx.shadowColor = '#ff44cc';
        ctx.fillStyle   = 'rgba(255, 150, 220, 0.9)';
        ctx.font        = '22px monospace';
        ctx.fillText('- DEEP NEBULA ZONE -', cx, cy + 18);
        if (el >= 3400 && Math.floor(now / 400) % 2 === 0) {
            ctx.shadowBlur = 0;
            ctx.fillStyle  = 'rgba(200, 220, 255, 0.85)';
            ctx.font       = '18px monospace';
            ctx.fillText('GET READY', cx, cy + 64);
        }
    }

    ctx.restore();
    ctx.textAlign = 'left';
}


// ============================================================
// 8-B. エンディングシーケンス描画
// ============================================================
function drawEndingSequence() {
    if (endingStartTime === 0) return;
    const el = Date.now() - endingStartTime;   // elapsed ms
    const cx = canvas.width  / 2;
    const cy = canvas.height / 2;

    // ── Flash (0-600ms): 白くフラッシュして演出の区切りを作る ──
    if (el < 600) {
        const fa = 1 - el / 600;
        ctx.fillStyle = `rgba(255, 255, 255, ${fa * 0.95})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        return;
    }

    // ── 共通: 星の上に暗めのオーバーレイ ──
    ctx.fillStyle = 'rgba(0, 0, 12, 0.75)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // ── MISSION COMPLETE (2000-5800ms) ──────────────────────────
    if (el >= 2000 && el < 5800) {
        let a = Math.min(1, (el - 2000) / 800);
        if (el > 5000) a *= Math.max(0, 1 - (el - 5000) / 800);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.textAlign   = 'center';

        // 大テキスト
        ctx.shadowBlur  = 55;
        ctx.shadowColor = '#99ccff';
        ctx.fillStyle   = '#ffffff';
        ctx.font        = 'bold 54px monospace';
        ctx.fillText('MISSION COMPLETE', cx, cy - 55);
        ctx.shadowBlur  = 0;

        // 装飾ライン
        const lg = ctx.createLinearGradient(cx - 240, 0, cx + 240, 0);
        lg.addColorStop(0,   'rgba(100, 180, 255, 0)');
        lg.addColorStop(0.5, 'rgba(100, 180, 255, 0.55)');
        lg.addColorStop(1,   'rgba(100, 180, 255, 0)');
        ctx.strokeStyle = lg; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - 240, cy - 32);
        ctx.lineTo(cx + 240, cy - 32);
        ctx.stroke();
        ctx.restore();
    }

    // ── FINAL SCORE (5000-8100ms) ────────────────────────────────
    if (el >= 5000 && el < 8100) {
        let a = Math.min(1, (el - 5000) / 600);
        if (el > 7500) a *= Math.max(0, 1 - (el - 7500) / 600);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.textAlign   = 'center';
        ctx.shadowBlur  = 18;
        ctx.shadowColor = '#44aaff';
        ctx.fillStyle   = '#88ccff';
        ctx.font        = '22px monospace';
        ctx.fillText('FINAL  SCORE', cx, cy - 30);
        ctx.shadowBlur  = 24;
        ctx.shadowColor = '#ffffff';
        ctx.fillStyle   = '#ffffff';
        ctx.font        = 'bold 50px monospace';
        ctx.fillText(score.toLocaleString(), cx, cy + 36);
        ctx.restore();
    }

    // ── Created by KENNY AI WORKS (7500-13500ms) ─────────────────
    if (el >= 7500 && el < 13500) {
        const fadeIn  = Math.min(1, (el - 7500) / 600);
        const fadeOut = el > 13000 ? Math.max(0, 1 - (el - 13000) / 500) : 1;
        ctx.save();
        ctx.globalAlpha = fadeIn * fadeOut;

        if (creditsLoaded) {
            // 画像表示（credits.png）
            const dw = 500;
            const dh = Math.round(dw * creditsImage.height / creditsImage.width);
            ctx.drawImage(creditsImage, cx - dw / 2, cy - dh / 2 + 55, dw, dh);
        } else {
            // フォールバック：キャンバス描画
            ctx.textAlign   = 'center';
            ctx.shadowBlur  = 22;
            ctx.shadowColor = '#ff2222';
            ctx.fillStyle   = 'rgba(255, 255, 255, 0.88)';
            ctx.font        = '18px monospace';
            ctx.fillText('Created by', cx, cy + 48);
            ctx.shadowBlur  = 32;
            ctx.shadowColor = '#ff3333';
            ctx.fillStyle   = '#ff5555';
            ctx.font        = 'bold 30px monospace';
            ctx.fillText('KENNY AI WORKS', cx, cy + 92);
        }
        ctx.restore();
    }

    // ── PRESS ENTER TO TITLE (13000ms+) ─────────────────────────
    if (el >= 13000) {
        const t     = Date.now() * 0.002;
        const alpha = 0.65 + Math.sin(t) * 0.35;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign   = 'center';
        ctx.fillStyle   = '#c0d8ff';
        ctx.font        = '18px monospace';
        ctx.fillText('PRESS ENTER TO TITLE', cx, canvas.height - 26);
        ctx.restore();
    }
}


// ============================================================
// 9. ゲームループ
// ============================================================
// requestAnimationFrame により、毎秒60回この関数が呼ばれる
// 「消す → 更新 → 描く」を繰り返すことでアニメーションになる

function gameLoop() {
    // --- 画面を毎フレームクリア ---
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // タイトル / HOW TO PLAY 画面（ゲームロジックをスキップ）
    if (gameState === 'title' || gameState === 'howToPlay') {
        updateStars();
        ctx.fillStyle = '#00000e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        drawStars();
        if (gameState === 'title')      drawTitleScreen();
        else                            drawHowToPlayScreen();
        requestAnimationFrame(gameLoop);
        return;
    }

    // エンディングシーケンス（ゲームロジックをスキップ、星・爆発のみ継続）
    if (gameState === 'ending') {
        updateStars();
        updateExplosions();
        ctx.fillStyle = '#00000e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        drawStars();
        drawExplosions();
        drawEndingSequence();
        requestAnimationFrame(gameLoop);
        return;
    }

    // --- 背景（Stage1: 濃紺 / Stage2: 紫がかった深宇宙）---
    const s2bg = currentStage === 2 || gamePhase === 'stageTransition';
    ctx.fillStyle = s2bg ? '#040014' : '#00000e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // --- 更新（位置を動かす）---
    const now = Date.now();
    updateStars(); // 星は常に流れ続ける（ポーズ中も流れる）
    if (!gameOver && !paused) {
        // 中ボスボーナス遅延加算 → stage2（wave2）フェーズ移行
        if (midBossDefeated && !midBossBonusAdded &&
            now - midBossDefeatedTime >= MID_BOSS_BONUS_DURATION) {
            score            += currentStage === 2 ? 1500 : 1000;
            midBossBonusAdded  = true;
            midBossDefeated    = false;
            gamePhase          = 'stage2';
            AudioManager.playBGM('game');  // wave2: ゲームBGMへ戻る
        }

        // 最終ボスボーナス遅延加算
        if (bossDefeated && !bossBonusAdded &&
            now - bossDefeatedTime >= FINAL_BOSS_BONUS_DURATION) {
            score        += currentStage === 2 ? 3000 : 2000;
            bossBonusAdded = true;
        }

        // ボス撃破から一定時間後：
        //   Stage1 → ステージ遷移演出（STAGE 1 CLEAR → ワープ → STAGE 2）
        //   Stage2 → 従来どおりエンディングへ
        if (bossDefeated && !stageClear && now - bossDefeatedTime >= STAGE_CLEAR_DELAY) {
            if (currentStage === 1) {
                bossDefeated         = false;
                gamePhase            = 'stageTransition';
                stageTransitionStart = now;
                AudioManager.stopBGM();
                AudioManager.playSE('clear');
            } else {
                stageClear      = true;
                gameState       = 'ending';
                endingStartTime = Date.now();
                AudioManager.playBGM('clear');
                AudioManager.playSE('clear');
            }
        }

        // ステージ遷移演出の進行（ワープ加速 → STAGE 2 開始）
        if (gamePhase === 'stageTransition') {
            const el = now - stageTransitionStart;
            if      (el < 1800) warpFactor = 1;
            else if (el < 2600) warpFactor = 1 + ((el - 1800) / 800) * 11;   // 加速
            else if (el < 4800) warpFactor = 12;                             // 巡航
            else                warpFactor = Math.max(1, 12 - ((el - 4800) / 800) * 11); // 減速
            if (el >= STAGE_TRANSITION_DURATION) beginStage2();
        }

        if (!stageClear) {
            // --- フェーズ遷移チェック ---
            if (gamePhase === 'midBossWarning' && now - midBossWarningStartTime >= BOSS_WARNING_DURATION) {
                spawnMidBoss();
                gamePhase = 'midBoss';
            }
            if (gamePhase === 'bossWarning' && now - bossWarningStartTime >= BOSS_WARNING_DURATION) {
                spawnBoss();
                gamePhase = 'boss';
            }

            updatePlayer();
            updateBeams();
            updateEnemies(now);       // 敵の出現・移動・発射（stage / stage2）
            updateEnemyBullets();     // 敵弾の移動
            updateMidBoss();          // 中ボスの移動・発射
            updateMidBossBullets();   // 中ボス弾の移動
            updateBoss();             // 最終ボスの移動・発射
            updateBossBullets();      // 最終ボス弾の移動
            updateItems();            // アイテムの移動
            checkCollisions();        // 当たり判定
            updatePickupEffects();
        }
        // 爆発はSTAGE CLEAR後も最後まで再生する
        updateExplosions();
    }

    // --- 描画前にコンテキスト状態を明示リセット ---
    // 前フレームの shadowBlur / globalAlpha 等の残留を防ぐ
    ctx.shadowBlur  = 0;
    ctx.shadowColor = 'transparent';
    ctx.globalAlpha = 1;
    ctx.textAlign   = 'left';

    // --- 描画（順番が奥→手前になるように）---
    if (s2bg) {
        updateNebulaAndDust();  // 星と同様、ポーズ中も背景は流れ続ける
        drawNebula();           // ネビュラ雲（最奥）
    }
    drawStars();           // 星
    if (s2bg) drawDust();  // 宇宙塵（星の手前を高速で流れる）
    drawItems();           // アイテム
    drawBeams();           // プレイヤービーム
    drawEnemies();         // 敵機
    drawEnemyBullets();    // 敵弾
    drawMidBoss();         // 中ボス
    drawMidBossBullets();  // 中ボス弾
    drawBoss();            // 最終ボス
    drawBossBullets();     // 最終ボス弾
    drawExplosions();      // 爆発エフェクト
    drawPickupEffects();   // 取得エフェクト
    drawPlayer();          // プレイヤー（一番手前）
    drawBossBonus();       // ボス撃破ボーナステキスト
    drawSpecialBonus();    // SPECIALボーナステキスト
    drawUI();              // UIは常に最前面

    // WARNING は全要素の上に重ねて表示
    if (gamePhase === 'midBossWarning') drawBossWarning(now);
    if (gamePhase === 'bossWarning')    drawBossWarning(now);

    // ステージ遷移演出（STAGE 1 CLEAR → STAGE 2）
    if (gamePhase === 'stageTransition') drawStageTransition(now);

    // PAUSED オーバーレイ（最前面）
    if (paused) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.shadowBlur  = 24;
        ctx.shadowColor = '#88ccff';
        ctx.fillStyle   = '#aaddff';
        ctx.font        = 'bold 56px monospace';
        ctx.textAlign   = 'center';
        ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2 - 16);
        ctx.restore();

        ctx.fillStyle = 'rgba(180, 220, 255, 0.75)';
        ctx.font      = '18px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('P : Resume', canvas.width / 2, canvas.height / 2 + 34);
        ctx.fillText('ESC : Return to Title', canvas.width / 2, canvas.height / 2 + 62);
        ctx.textAlign = 'left';
    }

    // --- 次のフレームをリクエスト ---
    requestAnimationFrame(gameLoop);
}

// gameLoop のエラーキャッチラッパー
// 予期しないエラーでゲームループが無音停止するのを防ぐ
const _rawGameLoop = gameLoop;
// eslint-disable-next-line no-global-assign
gameLoop = function() {
    try {
        _rawGameLoop();
    } catch (err) {
        console.error('[SPACE RESCUE] gameLoop エラー:', err);
        // エラー後もループを継続させてブラックスクリーンを回避
        requestAnimationFrame(gameLoop);
    }
};

// ゲーム開始！
// 最初のフレームが描かれる前に canvas を黒で塗りつぶし
// （ページ読み込み直後の一瞬の素のキャンバスを隠す）
ctx.fillStyle = '#00000e';
ctx.fillRect(0, 0, canvas.width, canvas.height);

// title_bg.png の読み込み完了（またはエラー）を待ってからループ開始。
// これにより、フォールバック描画（canvas生成のタイトル画面）が
// 一瞬表示されてから title_bg.png に切り替わるチラつきを防ぎ、
// 最初のフレームから自然に title_bg.png が表示される。
// 万一 onload/onerror が発火しない場合に備え、安全策として
// 一定時間後には必ずループを開始するタイムアウトも設ける。
let _gameLoopStarted = false;
function startGameLoopOnce() {
    if (_gameLoopStarted) return;
    _gameLoopStarted = true;
    gameLoop();
}
if (titleBgImage.complete) {
    // すでに読み込み済み（キャッシュ等）の場合は即座に開始
    titleBgLoaded = titleBgImage.naturalWidth > 0;
    startGameLoopOnce();
} else {
    setTimeout(startGameLoopOnce, 1500); // フォールバックの安全策
}
