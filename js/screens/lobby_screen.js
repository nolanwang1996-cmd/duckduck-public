/**
 * 🏠 大厅（主菜单）屏幕
 * 游戏入口：继续挑战/关卡选择 + 系统入口
 * 使用 750×1334 逻辑尺寸，按 s = screenW/750 缩放
 */
const { screenWidth, screenHeight, topOffset, ctx } = require('../env.js');
const { state } = require('../model.js');
const { CONF } = require('../config.js');
const { IMG, getPondBackgroundImage: getPondBg } = require('../resources.js');
const { drawText, drawSafe } = require('../utils.js');
// 保留 drawButton 兼容旧函数（本次大厅“沉浸式主场景”不再使用统一矩形按钮）
const { drawButton } = require('../ui_primitives.js');
const { UI_COLORS, UI_FONTS } = require('../ui_theme.js');
const modalManager = require('../ui/modal_manager.js'); // 🟢 [指令8.4] 使用新的 ModalManager
const { getLevelsFresh } = require('../levels_config.js');
const { gotoScreen } = require('../screen_router.js');
const { enterLevel } = require('../logic.js');
const { AUDIO } = require('../resources.js');
const { drawLevelSelectModal } = require('../ui/level_select_modal.js'); // 🟢 [指令8.3] 使用新的关卡选择弹窗
const { drawSupplyModal } = require('../ui/supply_modal.js'); // 🟢 [需求6] 补给系统
const { animValue } = require('../ui_motion.js');

// 逻辑尺寸（设计稿尺寸）
const LOGIC_WIDTH = 750;
const LOGIC_HEIGHT = 1626; // 🟢 [需求1] 调整到 750*1626

// 缩放比例
const scale = screenWidth / LOGIC_WIDTH;

// ============================
// 🏞️ Lobby: Immersive main scene
// ============================
function rand(min, max) { return min + Math.random() * (max - min); }

function getPondBackgroundImage() {
    const env = state.env || {};
    const bg = getPondBg(env);
    // 🟢 重要：不要回退到 IMG.bg（当前项目里 images/bg.jpg 缺失，会导致图片处于 broken state，drawImage 直接崩溃 -> 黑屏）
    return bg || ((IMG.bg_lobby && IMG.bg_lobby.complete) ? IMG.bg_lobby : null);
}

function ensureLobbyScene() {
    if (!state._lobbyScene) {
        state._lobbyScene = {
            frame: 0,
            duckweeds: [],
            ducks: [],
            ripples: [],
            hit: { logo: null, cta: null, places: {} }
        };
    }
    const s = state._lobbyScene;

    // 🟢 [优化] 轻量装饰浮萍（不影响真实游戏浮萍）- 增加数量让玩家看到鸭子吃浮萍
    if (!s.duckweeds || s.duckweeds.length === 0) {
        const count = 28; // 从14增加到28，让浮萍更多
        s.duckweeds = Array.from({ length: count }).map((_, i) => ({
            x: rand(40, screenWidth - 40),
            y: rand(topOffset + 120, screenHeight - 220),
            vx: rand(-0.14, 0.14),
            vy: rand(-0.06, 0.10),
            size: rand(18, 30),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.60, 0.90),
            kind: (i % 5 === 0) ? 'dense' : 'normal',
            isDead: false // 🟢 添加死亡标记，用于被鸭子吃掉
        }));
    }

    // 🟢 [优化] 2-3 只鸭子 idle 游动（装饰）- 从所有鸭子类型中随机选择
    if (!s.ducks || s.ducks.length === 0) {
        const { CONF } = require('../config.js');
        // 从所有鸭子类型中随机选择
        const allDuckTypes = Object.keys(CONF.DUCK_TYPES || {});
        const pickType = () => {
            // 尝试随机选择，确保有对应的sprite
            for (let i = 0; i < 20; i++) {
                const t = allDuckTypes[Math.floor(Math.random() * allDuckTypes.length)];
                if (IMG.duckSprites && IMG.duckSprites[t]) return t;
            }
            // fallback到默认类型
            if (IMG.duckSprites && IMG.duckSprites.cleaner) return 'cleaner';
            if (IMG.duckSprites && IMG.duckSprites.normal) return 'normal';
            return 'cleaner';
        };
        const duckCount = 2 + Math.floor(Math.random() * 2); // 随机2-3只
        s.ducks = Array.from({ length: duckCount }).map(() => ({
            type: pickType(),
            x: rand(screenWidth * 0.25, screenWidth * 0.75),
            y: rand(topOffset + 220, screenHeight - 260),
            tx: rand(screenWidth * 0.25, screenWidth * 0.75),
            ty: rand(topOffset + 220, screenHeight - 260),
            speed: rand(0.35, 0.55),
            phase: rand(0, Math.PI * 2),
            nextPick: 0,
            size: rand(50, 64),
            dir: Math.random() < 0.5 ? -1 : 1,
            prevX: 0, // 🟢 用于计算速度
            prevY: 0,
            targetDuckweed: null, // 🟢 目标浮萍
            eatCooldown: 0 // 🟢 吃浮萍冷却
        }));
    }

    if (!s.hit) s.hit = { logo: null, cta: null, places: {} };
    if (!s.ripples) s.ripples = [];
    return s;
}

function tickLobbyScene(s) {
    s.frame++;
    const t = s.frame / 60;

    // ripples update
    if (s.ripples && s.ripples.length > 0) {
        s.ripples.forEach(r => {
            r.life++;
            r.r += r.vr;
        });
        s.ripples = s.ripples.filter(r => r.life < r.maxLife);
    }

    // drift duckweeds
    const minX = -60, maxX = screenWidth + 60;
    const minY = topOffset + 80, maxY = screenHeight - 180;
    for (const d of s.duckweeds) {
        d.phase += 0.015;
        d.x += d.vx + Math.sin(d.phase) * 0.03;
        d.y += d.vy + Math.cos(d.phase * 0.8) * 0.02;
        if (d.x < minX) d.x = maxX;
        if (d.x > maxX) d.x = minX;
        if (d.y < minY) d.y = maxY;
        if (d.y > maxY) d.y = minY;
    }

    // 🟢 [优化] ducks idle swim + 吃浮萍逻辑
    for (const du of s.ducks) {
        du.prevX = du.x;
        du.prevY = du.y;
        
        // 🟢 吃浮萍逻辑
        if (du.eatCooldown > 0) {
            du.eatCooldown--;
        } else if (du.targetDuckweed && !du.targetDuckweed.isDead) {
            // 有目标浮萍，朝它游去
            const dx = du.targetDuckweed.x - du.x;
            const dy = du.targetDuckweed.y - du.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 25) {
                // 到达浮萍，吃掉它
                du.targetDuckweed.isDead = true;
                du.targetDuckweed = null;
                du.eatCooldown = 120; // 2秒冷却
            } else {
                // 朝浮萍游去
                du.tx = du.targetDuckweed.x;
                du.ty = du.targetDuckweed.y;
                du.dir = (du.tx < du.x) ? -1 : 1;
            }
        } else {
            // 寻找附近的浮萍
            let nearestDuckweed = null;
            let nearestDist = 80; // 搜索半径
            for (const dw of s.duckweeds) {
                if (dw.isDead) continue;
                const dist = Math.hypot(dw.x - du.x, dw.y - du.y);
                if (dist < nearestDist) {
                    nearestDist = dist;
                    nearestDuckweed = dw;
                }
            }
            if (nearestDuckweed) {
                du.targetDuckweed = nearestDuckweed;
            } else if (du.nextPick <= 0) {
                // 没有浮萍，随机游动
                du.tx = rand(screenWidth * 0.18, screenWidth * 0.82);
                du.ty = rand(topOffset + 220, screenHeight - 260);
                du.nextPick = Math.floor(rand(180, 360));
                du.dir = (du.tx < du.x) ? -1 : 1;
            } else {
                du.nextPick--;
            }
        }
        
        const dx = du.tx - du.x;
        const dy = du.ty - du.y;
        du.x += dx * du.speed * 0.02;
        du.y += dy * du.speed * 0.02;
        du.phase += 0.03;
    }
    
    // 🟢 移除被吃掉的浮萍，并补充新的
    const deadCount = s.duckweeds.filter(d => d.isDead).length;
    if (deadCount > 0) {
        s.duckweeds = s.duckweeds.filter(d => !d.isDead);
        // 补充新的浮萍
        for (let i = 0; i < deadCount; i++) {
            s.duckweeds.push({
                x: rand(40, screenWidth - 40),
                y: rand(topOffset + 120, screenHeight - 220),
                vx: rand(-0.14, 0.14),
                vy: rand(-0.06, 0.10),
                size: rand(18, 30),
                phase: rand(0, Math.PI * 2),
                alpha: rand(0.60, 0.90),
                kind: (Math.random() < 0.2) ? 'dense' : 'normal',
                isDead: false
            });
        }
    }
}

function drawWaterFlowOverlay(s) {
    const tex = IMG.ripple_soft;
    if (!tex || !tex.complete) return;

    const w = screenWidth;
    const h = screenHeight;
    const tile = Math.max(220, Math.floor(w * 0.45));
    const offX = Math.floor(((s.frame / 60) * 18) % tile);
    const offY = Math.floor(((s.frame / 60) * 10) % tile);

    ctx.save();
    ctx.globalAlpha = 0.10;
    for (let x = -tile; x < w + tile; x += tile) {
        for (let y = -tile; y < h + tile; y += tile) {
            drawSafe(tex, x - offX, y - offY, tile, tile);
        }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
}

function drawDecorDuckweed(s) {
    const texNormal = IMG.duckweed_normal;
    const texDense = IMG.duckweed_dense;
    if ((!texNormal || !texNormal.complete) && (!texDense || !texDense.complete)) return;
    ctx.save();
    for (const d of s.duckweeds) {
        const img = (d.kind === 'dense' ? texDense : texNormal) || texNormal;
        if (!img || !img.complete) continue;
        const bob = Math.sin(d.phase * 1.1) * 2.2;
        ctx.globalAlpha = d.alpha;
        drawSafe(img, d.x - d.size / 2, d.y - d.size / 2 + bob, d.size, d.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
}

function drawDecorDucks(s) {
    ctx.save();
    for (const du of s.ducks) {
        // 🟢 [优化] 绘制顺序：水波纹 → 投影 → 鸭子 → 倒影（参考游戏中的实现）
        const frame = s.frame || 0;
        const bob = Math.sin(du.phase) * 3.5;
        const waterY = du.y + 25;
        
        // 1. 水波纹（简化版）
        const vx = du.x - du.prevX;
        const vy = du.y - du.prevY;
        const speed = Math.hypot(vx, vy);
        if (speed > 0.1) {
            ctx.save();
            ctx.globalAlpha = 0.15;
            const rippleSize = 12 + Math.min(8, speed * 2);
            const rippleTex = IMG.ripple_soft;
            if (rippleTex && rippleTex.complete) {
                drawSafe(rippleTex, du.x - rippleSize / 2, waterY - rippleSize / 2, rippleSize, rippleSize);
            } else {
                ctx.strokeStyle = 'rgba(255,255,255,0.4)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.ellipse(du.x, waterY, rippleSize * 0.5, rippleSize * 0.3, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
        }
        
        // 2. 投影
        ctx.save();
        const shadowY = du.y + 25 + bob * 0.25;
        const shadowW = 36;
        const shadowH = 12;
        ctx.globalAlpha = 0.20;
        ctx.fillStyle = 'rgba(52,150,170,0.8)';
        ctx.shadowBlur = 20;
        ctx.shadowColor = 'rgba(52,150,170,0.3)';
        ctx.beginPath();
        ctx.ellipse(du.x, shadowY, shadowW * 0.52, shadowH * 0.48, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        
        // 3. 鸭子
        const img = (IMG.duckSprites && IMG.duckSprites[du.type]) || IMG.duck;
        if (img && img.complete) {
            const size = du.size;
            ctx.save();
            ctx.translate(du.x, du.y + bob);
            ctx.scale(du.dir, 1);
            drawSafe(img, -size / 2, -size / 2, size, size);
            ctx.restore();
        }
        
        // 4. 倒影（简化版）
        ctx.save();
        const reflectionY = du.y + 25 + bob * 0.22;
        ctx.globalAlpha = 0.25;
        if (img && img.complete) {
            const size = du.size * 0.6;
            ctx.translate(du.x, reflectionY);
            ctx.scale(1, -1); // y轴翻转
            ctx.scale(du.dir, 1);
            drawSafe(img, -size / 2, -size / 2, size, size);
        }
        ctx.restore();
    }
    ctx.restore();
}

function drawRipples(s) {
    if (!s.ripples || s.ripples.length === 0) return;
    ctx.save();
    for (const r of s.ripples) {
        const p = r.life / r.maxLife;
        const alpha = (1 - p) * 0.45;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = Math.max(1, 2.2 - p * 1.6);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
}

function drawSmallLogo(s) {
    const img = IMG.logo_duck;
    if (!img || !img.complete) return;
    // 🟢 [需求] Logo放大360%后居中，距离顶部100px（下移100px）
    const baseW = Math.min(128, Math.floor(screenWidth * 0.22));
    const aspect = img.width / img.height;
    const w = baseW * 3.6; // 放大360%（再放大20%）
    const h = Math.floor(w / aspect);
    const x = (screenWidth - w) / 2; // 居中
    const y = topOffset + 100; // 距离顶部100px（下移100px）
    drawSafe(img, x, y, w, h);
    s.hit.logo = { x, y, w, h };
}

function drawCornerHud() {
    const pad = 14;
    const hudW = Math.min(260, Math.floor(screenWidth * 0.38));
    const hudH = 42;
    const x = screenWidth - pad - hudW;
    const y = topOffset + pad;
    const r = hudH / 2;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.roundRect(x, y, hudW, hudH, r);
    ctx.fill();

    const iconSize = 18;
    const gap = 8;
    const coinX = x + 14;
    const baseline = y + hudH / 2 + 1;
    if (IMG.icon_coin && IMG.icon_coin.complete) {
        drawSafe(IMG.icon_coin, coinX, baseline - iconSize / 2, iconSize, iconSize);
    }
    ctx.font = `600 14px Arial`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(`¥${(state.money || 0).toFixed(2)}`, coinX + iconSize + gap, baseline);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.80)';
    ctx.fillText(`💎${state.warehouse?.swan_egg || 0}`, x + hudW - 14, baseline);
    ctx.restore();
}

function drawMainCTA(s) {
    // 文案：简化（不再显示大厅大标题/长文案）
    let btnText = '开始挑战';
    const hasProgress = (state.levelIndex !== undefined && state.levelIndex >= 0) || (state.money > CONF.INIT_MONEY);
    if (hasProgress) btnText = '继续挑战';

    // 🟢 [呼吸动效] 恢复呼吸动画
    const t = s.frame / 60;
    const breathTarget = 1 + 0.03 * Math.sin(t * 2.2);
    const pulse = animValue('lobby_cta_pulse', breathTarget, 0.18);

    // 🟢 [新样式] 根据设计稿尺寸（750px）缩放
    const scale = screenWidth / 750;
    
    // 🟢 [缩小30%] 固定尺寸：width: 236px * 2 * 0.7 = 330.4px, height: 60px * 2 * 0.7 = 84px
    const baseWidth = 236 * 2 * 0.7;
    const baseHeight = 60 * 2 * 0.7;
    const baseW = Math.floor(baseWidth * scale);
    const baseH = Math.floor(baseHeight * scale);
    
    // 🟢 [呼吸动效] 应用脉冲效果
    const w = Math.floor(baseW * pulse);
    const h = Math.floor(baseH * pulse);
    
    // 🟢 [新样式] padding: 12px 76px (上下12px，左右76px) - 放大2倍后缩小30%
    const paddingTop = Math.floor(12 * 2 * 0.7 * scale);
    const paddingBottom = Math.floor(12 * 2 * 0.7 * scale);
    const paddingLeft = Math.floor(76 * 2 * 0.7 * scale);
    const paddingRight = Math.floor(76 * 2 * 0.7 * scale);
    
    // 🟢 [新样式] border-radius: 16px - 放大2倍后缩小30%
    const baseR = Math.floor(16 * 2 * 0.7 * scale);
    const r = Math.floor(baseR * pulse);
    
    // 居中按钮（考虑脉冲效果）
    const x = Math.floor((screenWidth - w) / 2);
    const y = Math.floor(topOffset + screenHeight * 0.52 + 100); // 🟢 下移100px

    ctx.save();
    
    // 🟢 [新样式] 背景色：#ECA944
    ctx.fillStyle = '#ECA944';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();

    // 🟢 [新样式] border: 1px solid #967310 - 放大2倍后缩小30%
    ctx.strokeStyle = '#967310';
    ctx.lineWidth = Math.floor(1 * 2 * 0.7 * scale);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.stroke();

    // 🟢 [新样式] box-shadow: inset -2px -2px 4px rgba(148, 30, 30, 0.33) - 放大2倍后缩小30%
    // Canvas没有直接的内阴影，使用裁剪区域模拟内阴影效果
    const insetShadowX = Math.floor(-2 * 2 * 0.7 * scale);
    const insetShadowY = Math.floor(-2 * 2 * 0.7 * scale);
    const insetShadowBlur = Math.floor(4 * 2 * 0.7 * scale);
    
    // 保存当前状态并设置裁剪区域（按钮内部）
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.clip();
    
    // 创建内阴影：从左上角（-2px, -2px）开始，模糊4px - 放大2倍后缩小30%
    const shadowOffsetX = Math.floor(-2 * 2 * 0.7 * scale);
    const shadowOffsetY = Math.floor(-2 * 2 * 0.7 * scale);
    
    // 使用径向渐变创建内阴影效果
    const shadowCenterX = x + shadowOffsetX;
    const shadowCenterY = y + shadowOffsetY;
    const shadowRadius = insetShadowBlur * 2;
    
    const radialGradient = ctx.createRadialGradient(
        shadowCenterX, shadowCenterY, 0,
        shadowCenterX, shadowCenterY, shadowRadius
    );
    radialGradient.addColorStop(0, 'rgba(148, 30, 30, 0.33)');
    radialGradient.addColorStop(0.5, 'rgba(148, 30, 30, 0.2)');
    radialGradient.addColorStop(1, 'transparent');
    
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = radialGradient;
    ctx.fillRect(x, y, w, h);
    
    ctx.restore();

    // 🟢 [新样式] 文字位置：考虑内边距（padding）
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const contentHeight = h - paddingTop - paddingBottom;
    const textY = y + paddingTop + contentHeight / 2;
    
    // 文字样式 - 放大2倍后缩小30%
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.font = `900 ${Math.floor(28 * 2 * 0.7 * scale)}px Arial`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(btnText, x + w / 2, textY);
    
    ctx.restore();

    s.hit.cta = { x: x, y: y, w: w, h: h, cx: x + w / 2, cy: y + h / 2 };
}

function drawWorldPlaces(s) {
    const baseY = screenHeight - 120;
    const iconSize = 56; // 放大图标尺寸
    const centers = [
        { id: 'barn', label: '鸭棚', x: screenWidth * 0.18, icon: IMG.icon_barn },
        { id: 'market', label: '补给', x: screenWidth * 0.40, icon: IMG.icon_shop }, // 市场改名为补给，打开商店
        { id: 'supply', label: '仓库', x: screenWidth * 0.62, icon: IMG.icon_warehouse }, // 补给改名为仓库，用 icon_warehouse
        { id: 'settings', label: '设置', x: screenWidth * 0.84, icon: IMG.icon_settings }
    ];
    s.hit.places = {};

    for (let i = 0; i < centers.length; i++) {
        const p = centers[i];
        const phase = (s.frame / 120) + i * 0.9;
        const bob = Math.sin(phase) * 3;
        const x = Math.floor(p.x);
        const y = Math.floor(baseY + bob);
        const hitR = iconSize / 2 + 8; // 点击区域稍大一些
        s.hit.places[p.id] = { x, y: y - iconSize / 2, r: hitR };

        // 只绘制图标，不绘制背景
        ctx.save();
        if (p.icon && p.icon.complete) {
            drawSafe(p.icon, x - iconSize / 2, y - iconSize / 2, iconSize, iconSize);
        }
        ctx.restore();

        // 绘制标签
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.font = `600 ${Math.floor(12 * (screenWidth / 750))}px Arial`;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.shadowColor = 'rgba(0,0,0,0.18)';
        ctx.shadowBlur = 3;
        ctx.shadowOffsetY = 1;
        ctx.fillText(p.label, x, y + iconSize / 2 + 8);
        ctx.restore();
    }
}

/**
 * 将逻辑坐标转换为屏幕坐标
 */
function toScreen(logicValue) {
    return logicValue * scale;
}

/**
 * 绘制大厅屏幕
 */
function drawLobbyScreen() {
    const s = ensureLobbyScene();
    tickLobbyScene(s);

    // 🟢 [修复黑屏] 确保画布被清除
    ctx.clearRect(0, 0, screenWidth, screenHeight);
    
    // 背景改为动态鱼塘场景
    const bg = getPondBackgroundImage();
    // 🟢 重要：使用 drawSafe，避免 drawImage 对 broken image 抛异常导致整屏黑
    if (bg && bg.complete && bg.width > 0 && bg.height > 0) {
        drawSafe(bg, 0, 0, screenWidth, screenHeight);
    } else {
        ctx.fillStyle = '#2E8BC0';
        ctx.fillRect(0, 0, screenWidth, screenHeight);
    }
    drawWaterFlowOverlay(s);     // 水面轻微流动
    drawDecorDuckweed(s);        // 浮萍随机漂移
    drawDecorDucks(s);           // 2-3 只鸭子 idle 游动
    drawRipples(s);              // 点击涟漪

    // 1) 删除大厅大标题文字，仅保留小 LOGO 于左上角
    drawSmallLogo(s);

    // 4) 金币/钻石移至角落 HUD 样式，降低视觉权重
    drawCornerHud();

    // 3) “继续挑战”全屏唯一主按钮（暖色/厚按钮/呼吸动效）
    drawMainCTA(s);

    // 5/6/7) 底部功能入口重构为“世界地点”，独立形态+低频 idle 动效
    drawWorldPlaces(s);
    
    // 绘制打开的弹窗
    drawModals();
}

// 🟢 [沉浸式大厅] 旧的 drawTopSection/drawContinueButton/drawLevelSelectButton/drawEntryCards 已被替换为
// drawSmallLogo/drawCornerHud/drawMainCTA/drawWorldPlaces。旧函数保留以便回滚对比，但不再被调用。

/**
 * 绘制顶部区域（Logo + 玩家钱包）
 */
function drawTopSection() {
    // Logo 区域（逻辑坐标：375, 50）- 🟢 上移更多
    // 🟢 [指令8.3] Logo宽度放大到屏幕宽度的100%
    const logoLogicY = 50; // 改为50
    const logoLogicH = 200;
    
    if (IMG.logo_duck && IMG.logo_duck.complete) {
        // 🟢 [需求2] Logo 等比拉伸，不变形
        const logoAspectRatio = IMG.logo_duck.width / IMG.logo_duck.height;
        const logoW = screenWidth; // 100% 屏幕宽度
        const logoH = logoW / logoAspectRatio; // 按原始宽高比计算高度
        const logoX = 0;
        const logoY = topOffset + toScreen(logoLogicY);
        drawSafe(IMG.logo_duck, logoX, logoY, logoW, logoH);
    }
    
    // 玩家钱包（逻辑坐标：375, 360）
    const walletLogicY = 360;
    const walletY = topOffset + toScreen(walletLogicY);
    
    // 金币
    const coinText = `¥${(state.money || 0).toFixed(2)}`;
    const coinIconSize = toScreen(32);
    const coinX = screenWidth / 2 - toScreen(100);
    
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    if (IMG.icon_coin && IMG.icon_coin.complete) {
        drawSafe(IMG.icon_coin, coinX - coinIconSize / 2, walletY - coinIconSize / 2, coinIconSize, coinIconSize);
    }
    
    ctx.font = `${toScreen(28)}px Arial`;
    ctx.fillStyle = UI_COLORS.uiText;
    ctx.fillText(coinText, coinX + toScreen(40), walletY);
    
    // 钻石（如果有）
    const diamondText = `💎${state.warehouse?.swan_egg || 0}`;
    const diamondX = screenWidth / 2 + toScreen(100);
    ctx.fillText(diamondText, diamondX, walletY);
    
    ctx.restore();
}

/**
 * 绘制主按钮：继续挑战
 */
function drawContinueButton() {
    // 🟢 按钮高度160px（增加60%），宽度自适应
    const btnLogicY = 480;
    const btnLogicH = 160; // 高度160px（逻辑坐标，原100px增加60%）
    
    // 确定按钮文本
    let btnText = '开始挑战';
    const hasProgress = (state.levelIndex !== undefined && state.levelIndex >= 0) || 
                       (state.money > CONF.INIT_MONEY);
    if (hasProgress) {
        const LEVELS_FRESH = getLevelsFresh();
        if (LEVELS_FRESH && LEVELS_FRESH.length > 0) {
            const currentLevel = state.levelIndex !== undefined ? state.levelIndex : 0;
            const levelConfig = LEVELS_FRESH[currentLevel];
            if (levelConfig) {
                btnText = `继续挑战 - ${levelConfig.name || `关卡 ${levelConfig.id}`}`;
            } else {
                btnText = '继续挑战';
            }
        } else {
            btnText = '继续挑战';
        }
    }
    
    // 🟢 宽度自适应：根据文字长度计算
    ctx.save();
    ctx.font = `${toScreen(28)}px Arial`;
    const textMetrics = ctx.measureText(btnText);
    const textWidth = textMetrics.width;
    ctx.restore();
    
    const btnPadding = toScreen(40); // 左右内边距
    const btnW = textWidth + btnPadding * 2;
    const btnH = toScreen(btnLogicH);
    const btnX = (screenWidth - btnW) / 2;
    const btnY = topOffset + toScreen(btnLogicY);
    
    drawButton(btnX, btnY, btnW, btnH, 'normal', 'primary', {
        text: btnText,
        scale: scale
    });
}

/**
 * 绘制次按钮：关卡选择
 */
function drawLevelSelectButton() {
    // 🟢 按钮高度160px（增加60%），宽度自适应
    const btnLogicY = 620;
    const btnLogicH = 160; // 高度160px（逻辑坐标，原100px增加60%）
    const btnText = '关卡选择';
    
    // 🟢 宽度自适应：根据文字长度计算
    ctx.save();
    ctx.font = `${toScreen(28)}px Arial`;
    const textMetrics = ctx.measureText(btnText);
    const textWidth = textMetrics.width;
    ctx.restore();
    
    const btnPadding = toScreen(40); // 左右内边距
    const btnW = textWidth + btnPadding * 2;
    const btnH = toScreen(btnLogicH);
    const btnX = (screenWidth - btnW) / 2;
    const btnY = topOffset + toScreen(btnLogicY);
    
    drawButton(btnX, btnY, btnW, btnH, 'normal', 'secondary', {
        text: btnText,
        scale: scale
    });
}

/**
 * 绘制入口卡片（2×2）
 * 卡片顺序：鸭棚/图鉴、生鲜仓库、补给(商店+背包+装备)、设置
 */
function drawEntryCards() {
    // 逻辑坐标：起始 Y = 750，卡片尺寸：340×140，间距：20
    const cardStartLogicY = 750;
    const cardLogicW = 340;
    const cardLogicH = 140;
    const cardLogicGap = 20;
    const cardMargin = (LOGIC_WIDTH - cardLogicW * 2 - cardLogicGap) / 2; // 左右边距
    
    const cards = [
        { type: 'barn', title: '鸭棚', icon: IMG.icon_barn, subTitle: '图鉴' },
        { type: 'warehouse', title: '生鲜仓库', icon: IMG.icon_shop }, // 🟢 [指令8.3] 使用 icon_shop
        { type: 'supply', title: '补给', icon: IMG.icon_shop, subTitle: '商店·背包·装备' }, // 🟢 [指令8.3] 使用 icon_shop
        { type: 'settings', title: '设置', icon: IMG.icon_settings }
    ];
    
    cards.forEach((card, idx) => {
        const row = Math.floor(idx / 2);
        const col = idx % 2;
        
        const cardLogicX = cardMargin + col * (cardLogicW + cardLogicGap);
        const cardLogicY = cardStartLogicY + row * (cardLogicH + cardLogicGap);
        
        const cardX = toScreen(cardLogicX);
        const cardY = topOffset + toScreen(cardLogicY);
        const cardW = toScreen(cardLogicW);
        const cardH = toScreen(cardLogicH);
        
        // 卡片背景
        ctx.save();
        ctx.fillStyle = UI_COLORS.uiPanel;
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, toScreen(22));
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = UI_COLORS.uiStroke;
        ctx.lineWidth = 2 * scale;
        ctx.stroke();
        
        // 标题
        const titleY = cardY + toScreen(30);
        drawText(card.title, cardX + cardW / 2, titleY, toScreen(UI_FONTS.fontBody), UI_COLORS.uiText, {
            stroke: true,
            strokeColor: UI_COLORS.uiTextDark,
            strokeWidth: 3 * scale
        });
        
        // 副标题（如果有）
        if (card.subTitle) {
            const subTitleY = cardY + toScreen(55);
            drawText(card.subTitle, cardX + cardW / 2, subTitleY, toScreen(UI_FONTS.fontSmall), UI_COLORS.uiTextMuted, {
                stroke: false
            });
        }
        
        // 图标 - 🟢 改成64*64px
        if (card.icon && card.icon.complete) {
            const iconSize = toScreen(64); // 改为64
            const iconY = cardY + toScreen(85);
            drawSafe(card.icon, cardX + cardW / 2 - iconSize / 2, iconY, iconSize, iconSize);
        }
        
        ctx.restore();
    });
}

/**
 * 绘制弹窗
 */
function drawModals() {
    const modal = state.modal;
    if (!modal || !modal.type) return;
    
    // 🟢 [指令8.3] 使用新的关卡选择弹窗
    // 🟢 [需求6] 使用新的补给系统弹窗
    switch (modal.type) {
        case 'levelSelect':
            drawLevelSelectModal();
            break;
        case 'supply':
            drawSupplyModal();
            break;
        case 'barn':
            // ✅ [使用新版本] 使用重写后的 barn_modal.js 版本，避免点击穿透bug
            try {
                const { drawBarnModal } = require('../ui/barn_modal.js');
                drawBarnModal();
            } catch (e) {
                console.error('[lobby] drawBarnModal error:', e);
            }
            break;
        case 'warehouse':
        case 'settings':
            // 这些弹窗复用游戏内弹窗绘制（render.js）
            try {
                const { drawWarehousePopup, drawPause } = require('../render.js');
                if (modal.type === 'warehouse') drawWarehousePopup();
                else if (modal.type === 'settings') drawPause(); // settings 复用暂停面板
            } catch (e) {
                // ignore
            }
            break;
    }
}

// 🟢 [指令8.3] 旧的关卡选择弹窗已移除，使用新的 level_select_modal.js

/**
 * 处理大厅点击事件
 * @param {number} x - 点击X坐标（屏幕坐标）
 * @param {number} y - 点击Y坐标（屏幕坐标）
 * @returns {boolean} 是否处理了点击
 */
function handleLobbyClick(x, y) {
    // 有弹窗时：交给 input_handler.js 的全局弹窗点击逻辑处理（含关闭/遮罩/Tab等）
    if (state.modal && state.modal.type) return false;

    const s = ensureLobbyScene();

    // 左上角小 LOGO：低权重入口 -> 关卡选择
    if (s.hit && s.hit.logo) {
        const r = s.hit.logo;
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
            AUDIO.play('btn');
            modalManager.push('levelSelect');
            return true;
        }
    }

    // 主 CTA：继续挑战（点击触发水波扩散）
    if (s.hit && s.hit.cta) {
        const b = s.hit.cta;
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
            AUDIO.play('btn');

            // ripple (water spread)
            s.ripples.push({ x, y, r: 6, vr: 3.6, life: 0, maxLife: 36 });
            s.ripples.push({ x, y, r: 16, vr: 4.2, life: 0, maxLife: 44 });

            const LEVELS_FRESH = getLevelsFresh();
            if (!LEVELS_FRESH || LEVELS_FRESH.length === 0) return true;

            let targetLevelIndex = state.levelIndex;
            if (targetLevelIndex === undefined || targetLevelIndex < 0) targetLevelIndex = 0;
            const highestUnlocked = state.levelIndex !== undefined ? state.levelIndex : 0;
            targetLevelIndex = Math.min(targetLevelIndex, highestUnlocked);

            enterLevel(targetLevelIndex, true);
            gotoScreen('game');
            return true;
        }
    }

    // 底部世界地点：鸭棚/市场/补给/设置
    const places = (s.hit && s.hit.places) ? s.hit.places : {};
    const hitCircle = (p) => {
        const dx = x - p.x;
        const dy = y - p.y;
        return (dx * dx + dy * dy) <= (p.r * p.r);
    };

    if (places.barn && hitCircle(places.barn)) {
        AUDIO.play('btn');
        // 🛑 [修复] 打开鸭棚时，确保关闭 levelWin modal，防止重叠
        if (modalManager.isOpen('levelWin')) {
            modalManager.pop();
        }
        // 🛑 [修复] 清理 levelWin 相关状态，防止残留
        state.showLevelUp = false;
        state.isLevelClear = false;
        modalManager.push('barn', { pageField: 0, pageBarn: 0 });
        return true;
    }
    if (places.market && hitCircle(places.market)) {
        AUDIO.play('btn');
        // 市场改名为"补给"，打开商店
        modalManager.push('supply');
        return true;
    }
    if (places.supply && hitCircle(places.supply)) {
        AUDIO.play('btn');
        // 补给改名为"仓库"，打开产品仓库
        modalManager.push('warehouse');
        return true;
    }
    if (places.settings && hitCircle(places.settings)) {
        AUDIO.play('btn');
        modalManager.push('settings');
        return true;
    }

    return false;
}

module.exports = {
    drawLobbyScreen,
    handleLobbyClick
};
