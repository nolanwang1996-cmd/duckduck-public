/**
 * 🌊 Effects - pooled water effects for main scene
 * - RipplePool: expanding ring ripples (object pool)
 * - Bubble/Splash: small pooled particles for peck / movement accents
 *
 * Important: this module avoids per-spawn allocations (objects are pre-created and reused).
 */
const { state } = require('./model.js');
const { ctx, screenWidth, screenHeight } = require('./env.js');
const { IMG } = require('./resources.js');
const { drawSafe } = require('./utils.js');

function ensureEffects() {
    if (!state._effects) {
        const makePool = (n, factory) => {
            const arr = new Array(n);
            for (let i = 0; i < n; i++) arr[i] = factory();
            return arr;
        };

        state._effects = {
            ripple: {
                cursor: 0,
                items: makePool(160, () => ({
                    active: false,
                    x: 0, y: 0,
                    r: 0, vr: 0,
                    rot: 0,
                    rx: 1.0, ry: 0.65,
                    life: 0, maxLife: 0,
                    alpha: 0.0,
                    width: 1.2
                }))
            },
            bubble: {
                cursor: 0,
                items: makePool(180, () => ({
                    active: false,
                    x: 0, y: 0,
                    vx: 0, vy: 0,
                    r: 2,
                    life: 0, maxLife: 0
                }))
            },
            splash: {
                cursor: 0,
                items: makePool(140, () => ({
                    active: false,
                    x: 0, y: 0,
                    vx: 0, vy: 0,
                    r: 1.5,
                    life: 0, maxLife: 0
                }))
            }
        };
    }
    return state._effects;
}

function rand(min, max) { return min + Math.random() * (max - min); }

/**
 * Spawn a ring ripple.
 * @param {number} x
 * @param {number} y
 * @param {number} strength 0.5..3.0 typical
 */
function spawnRipple(x, y, strength = 1.0) {
    const fx = ensureEffects();
    const pool = fx.ripple;
    const it = pool.items[pool.cursor];
    pool.cursor = (pool.cursor + 1) % pool.items.length;

    const s = Math.max(0.2, Math.min(3.5, strength));
    it.active = true;
    it.x = x;
    it.y = y;
    // 🟢 [调优] 更小更慢（更像“水面涟漪”而非爆炸）
    it.r = 5 + s * 1.6;
    it.vr = 2.0 + s * 1.4;
    it.rot = rand(-0.35, 0.35);
    it.rx = 1.0 + rand(-0.08, 0.10);
    it.ry = 0.62 + rand(-0.06, 0.06);
    it.life = 0;
    it.maxLife = Math.floor(18 + s * 12);
    // 🟢 [调优] 整体更克制
    it.alpha = 0.18 + s * 0.03;
    it.width = 0.9 + s * 0.40;
}

function spawnBubble(x, y, strength = 1.0, count = 4) {
    const fx = ensureEffects();
    const pool = fx.bubble;
    const c = Math.max(1, Math.min(10, Math.floor(count)));
    const s = Math.max(0.2, Math.min(3.5, strength));

    for (let i = 0; i < c; i++) {
        const it = pool.items[pool.cursor];
        pool.cursor = (pool.cursor + 1) % pool.items.length;
        it.active = true;
        it.x = x + rand(-6, 6);
        it.y = y + rand(-2, 4);
        it.vx = rand(-0.25, 0.25);
        it.vy = -rand(0.6, 1.6) * (0.8 + s * 0.2);
        it.r = rand(1.6, 3.8) * (0.85 + s * 0.12);
        it.life = 0;
        it.maxLife = Math.floor(rand(18, 34));
    }
}

function spawnSplash(x, y, strength = 1.0, count = 6) {
    // 🟢 [调优] 默认禁用“飞溅点”（很容易显得廉价/满屏），需要时再单独打开
    // （目前啄食流程已改为普通浮萍不溅水，荷花也用少量 bubble+ripple 足够）
    return;
    const fx = ensureEffects();
    const pool = fx.splash;
    const c = Math.max(1, Math.min(14, Math.floor(count)));
    const s = Math.max(0.2, Math.min(3.5, strength));

    for (let i = 0; i < c; i++) {
        const it = pool.items[pool.cursor];
        pool.cursor = (pool.cursor + 1) % pool.items.length;
        it.active = true;
        it.x = x + rand(-8, 8);
        it.y = y + rand(-2, 2);
        it.vx = rand(-1.2, 1.2) * (0.7 + s * 0.25);
        it.vy = -rand(1.2, 2.8) * (0.7 + s * 0.25);
        it.r = rand(1.2, 2.2) * (0.9 + s * 0.12);
        it.life = 0;
        it.maxLife = Math.floor(rand(10, 18));
    }
}

function updateEffects() {
    const fx = state._effects;
    if (!fx) return;

    // ring ripples
    for (const r of fx.ripple.items) {
        if (!r.active) continue;
        r.life++;
        r.r += r.vr;
        if (r.life >= r.maxLife) r.active = false;
    }

    // bubbles
    for (const b of fx.bubble.items) {
        if (!b.active) continue;
        b.life++;
        b.x += b.vx;
        b.y += b.vy;
        b.vy -= 0.01; // buoyancy-ish
        if (b.life >= b.maxLife) b.active = false;
    }

    // splash droplets
    for (const s of fx.splash.items) {
        if (!s.active) continue;
        s.life++;
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.18; // gravity
        s.vx *= 0.98;
        if (s.life >= s.maxLife) s.active = false;
    }
}

/**
 * Draw under-duck layer: ripples (rings or ripple texture).
 */
function drawEffectsUnder() {
    const fx = state._effects;
    if (!fx) return;
    // 🟢 [调优] 禁用纹理波纹（ripple_soft 噪点会像"水花四散"），改用干净椭圆描边
    const tex = null;

    // 🟢 [荷叶保护区域] 导入检测函数
    const { isInLotusProtectionZone } = require('./model.js');

    ctx.save();
    // 🟢 [荷叶保护区域] 使用裁剪区域排除保护区域（基于固定位置）
    ctx.beginPath();
    ctx.rect(0, 0, screenWidth, screenHeight);
    // 定义荷叶保护区域（与isInLotusProtectionZone中的定义一致）
    const refWidth = 750;
    const refHeight = 1626;
    const scaleX = screenWidth / refWidth;
    const scaleY = screenHeight / refHeight;
    const lotusZones = [
        { x: 0, y: 626, w: 200, h: 180 },
    ];
    // 为每个荷叶保护区域添加裁剪排除
    for (let zone of lotusZones) {
        const scaledX = zone.x * scaleX;
        const scaledY = zone.y * scaleY;
        const scaledW = zone.w * scaleX;
        const scaledH = zone.h * scaleY;
        ctx.moveTo(scaledX + scaledW, scaledY);
        ctx.lineTo(scaledX + scaledW, scaledY + scaledH);
        ctx.lineTo(scaledX, scaledY + scaledH);
        ctx.lineTo(scaledX, scaledY);
        ctx.closePath();
    }
    ctx.clip();
    
    for (const r of fx.ripple.items) {
        if (!r.active) continue;
        // 🟢 [荷叶保护区域] 如果水波在保护区域内，跳过
        if (isInLotusProtectionZone(r.x, r.y, r.r * Math.max(r.rx, r.ry))) continue;
        
        const t = r.life / r.maxLife;
        const alpha = r.alpha * (1 - t);

        if (tex && tex.complete) {
            const size = r.r * 2.2;
            ctx.globalAlpha = alpha;
            ctx.save();
            ctx.translate(r.x, r.y);
            ctx.rotate(r.rot);
            ctx.scale(r.rx, r.ry);
            drawSafe(tex, -size / 2, -size / 2, size, size);
            ctx.restore();
        } else {
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = 'rgba(255,255,255,0.40)';
            ctx.lineWidth = r.width * (1 - t * 0.6);
            ctx.beginPath();
            ctx.ellipse(r.x, r.y, r.r * r.rx, r.r * r.ry, r.rot, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
}

/**
 * Draw over-duck layer: bubbles + splash.
 */
function drawEffectsOver() {
    const fx = state._effects;
    if (!fx) return;

    ctx.save();
    // bubbles
    for (const b of fx.bubble.items) {
        if (!b.active) continue;
        const t = b.life / b.maxLife;
        const alpha = 0.20 * (1 - t);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * (1 + t * 0.2), 0, Math.PI * 2);
        ctx.stroke();
    }

    // splash droplets
    for (const s of fx.splash.items) {
        if (!s.active) continue;
        const t = s.life / s.maxLife;
        const alpha = 0.24 * (1 - t);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (1 - t * 0.3), 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.restore();
}

module.exports = {
    ensureEffects,
    spawnRipple,
    spawnBubble,
    spawnSplash,
    updateEffects,
    drawEffectsUnder,
    drawEffectsOver
};


