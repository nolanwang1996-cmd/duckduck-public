/**
 * 🖌️ 渲染系统 (v101.0)
 * 全面UI优化：精致按钮、点击效果、剧情页美化
 */
const { screenWidth, screenHeight, topOffset, ctx, sysInfo } = require('./env.js');
const { CONF, isDuckUnlocked } = require('./config.js');
const { IMG } = require('./resources.js');
const { state } = require('./model.js');
const { drawText, drawSafe, drawPopupPanel } = require('./utils.js');
const { getTopHudLayout, getRightIconLayout, getBottomControlsLayout, getPopupLayout, getBagGridLayout, getShopLayout, getRankLayout, getPausedLayout, getSettingsLayout, getDogPopupLayout, getWarehouseLayout, getStartLayout, getLevelUpLayout, getStoryLayout, getGuideLayout, getGameOverLayout, getBarnPopupLayout, getDuckTypeSelectLayout } = require('./ui_layout.js');

let cachedAvatarImg = null;
const imagePool = {};

function getAvatarImage(url) {
    if (!url) return null;
    if (imagePool[url]) return imagePool[url];
    let img = wx.createImage();
    img.src = url;
    imagePool[url] = img; 
    return img;
}

function wrapText(text, x, y, maxWidth, lineHeight) {
    if (!text) return y;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    let paragraphs = text.split('\n'); let testY = y;
    for (let p of paragraphs) {
        let words = p.split(''); let line = '';
        for(let n = 0; n < words.length; n++) {
            let testLine = line + words[n];
            let metrics = ctx.measureText(testLine);
            if (metrics.width > maxWidth && n > 0) { ctx.fillText(line, x, testY); line = words[n]; testY += lineHeight; } else { line = testLine; }
        }
        ctx.fillText(line, x, testY); testY += lineHeight * 1.5; 
    }
    return testY; 
}

function drawButton(img, x, y, w, h, text, textSize=18) {
    if (img && img.src) drawSafe(img, x, y, w, h);
    else { ctx.fillStyle = '#2196F3'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); }
    if(text) drawText(text, x + w/2, y + h/2 - 2, textSize, '#FFF', { stroke: true, strokeColor: '#2E3E4E', strokeWidth: 3 });
}

// 🎨 新的精致按钮系统
function drawPrettyButton(config) {
    let { x, y, w, h, text, subText = '', colorType = 'blue', icon = null, scale = 1, disabled = false, r = 16, buttonId = null } = config;
    
    // 🟢 [任务⑬] 应用按钮按下动画
    let pressScale = 1.0;
    if (buttonId) {
        const { getButtonPressScale } = require('./ui_motion.js');
        pressScale = getButtonPressScale(buttonId);
    }
    
    // 应用缩放（包含按下动画）
    let dw = w * scale * pressScale, dh = h * scale * pressScale;
    let dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
    
    // 更圆润的圆角
    let actualR = Math.min(r, dh / 2);
    
        ctx.save();
    
    const colors = {
        // 🟢 [批次F] 主按钮：降饱和绿（更成熟，不刺眼）
        buy: {
            gradTop: '#7FCFA3', gradMid: '#4FAF7A', gradBot: '#3A8F63',
            highlight: 'rgba(255,255,255,0.26)', shadow: 'rgba(0,0,0,0.18)',
            text: '#F3F0E6', subText: 'rgba(255,255,255,0.86)'
        },
        // 🟢 [批次F] 次按钮：木质/自然色系，明度低于 buy
        wood: {
            gradTop: '#B98A52', gradMid: '#8F6136', gradBot: '#6E4A28',
            highlight: 'rgba(255,255,255,0.20)', shadow: 'rgba(0,0,0,0.18)',
            text: '#F3F0E6', subText: 'rgba(255,255,255,0.82)'
        },
        green: { 
            gradTop: '#81C784', gradMid: '#4CAF50', gradBot: '#388E3C',
            stroke: '#2E7D32', highlight: 'rgba(255,255,255,0.4)', shadow: 'rgba(27,94,32,0.5)'
        },
        blue: { 
            gradTop: '#64B5F6', gradMid: '#2196F3', gradBot: '#1976D2',
            stroke: '#1565C0', highlight: 'rgba(255,255,255,0.4)', shadow: 'rgba(13,71,161,0.5)'
        },
        orange: { 
            gradTop: '#FFB74D', gradMid: '#FF9800', gradBot: '#F57C00',
            stroke: '#EF6C00', highlight: 'rgba(255,255,255,0.4)', shadow: 'rgba(230,81,0,0.5)'
        },
        red: { 
            gradTop: '#EF5350', gradMid: '#E53935', gradBot: '#C62828',
            stroke: '#B71C1C', highlight: 'rgba(255,255,255,0.3)', shadow: 'rgba(183,28,28,0.5)'
        },
        cyan: { 
            gradTop: '#4DD0E1', gradMid: '#00BCD4', gradBot: '#0097A7',
            stroke: '#00838F', highlight: 'rgba(255,255,255,0.4)', shadow: 'rgba(0,96,100,0.5)'
        },
        gray: { 
            gradTop: '#BDBDBD', gradMid: '#9E9E9E', gradBot: '#757575',
            stroke: '#616161', highlight: 'rgba(255,255,255,0.2)', shadow: 'rgba(66,66,66,0.5)'
        }
    };
    
    let c = disabled ? colors.gray : (colors[colorType] || colors.blue);
    
    // 阴影（轻立体）
    ctx.fillStyle = c.shadow || 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.roundRect(dx + 2, dy + 6, dw, dh, actualR); ctx.fill();
    
    // 主体渐变
    let grad = ctx.createLinearGradient(dx, dy, dx, dy + dh);
    grad.addColorStop(0, c.gradTop);
    grad.addColorStop(0.5, c.gradMid);
    grad.addColorStop(1, c.gradBot);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(dx, dy, dw, dh, actualR); ctx.fill();
    
    // ✅ [移除高光] 顶部高光已移除（用户要求保持一致性）

    // 底缘暗边（轻立体）
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = 'rgba(0,0,0,0.26)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(dx + 1, dy + 1, dw - 2, dh - 2, actualR); ctx.stroke();
    ctx.globalAlpha = 1;
    
    // 🟢 [批次F] 禁止黑描边：不画硬边框（只留高光/暗边）
    
    // 内容布局
    let hasIcon = icon && icon.complete;
    // 固定图标大小为 32px（或随按钮高度缩放）
    let fixedIconSize = Math.min(32, Math.floor(dh * 0.56));
    let iconX = dx + 18;
    let textX;
    
    if (hasIcon) {
        let iconY = dy + (dh - fixedIconSize) / 2;
        drawSafe(icon, iconX, iconY, fixedIconSize, fixedIconSize);
        // 图标与文字拉开间距：文字在“剩余区域”居中
        const gap = 18;
        const padR = 16;
        const textAreaX = iconX + fixedIconSize + gap;
        const textAreaW = (dx + dw - padR) - textAreaX;
        textX = textAreaX + Math.max(0, textAreaW) / 2;
    } else {
        textX = dx + dw / 2;
    }
    
    // 文字
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let mainY = subText ? dy + dh * 0.38 : dy + dh / 2;
    let fontSize = Math.floor(17 * scale);
    
    // 🟢 [批次F] 无黑描边：改为轻阴影（更高级）
    ctx.font = `900 ${fontSize}px Arial`;
    ctx.shadowColor = 'rgba(0,0,0,0.18)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;
    ctx.fillStyle = disabled ? '#E0E0E0' : (c.text || '#F3F0E6');
    ctx.fillText(text, textX, mainY);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    
    // 副文字
    if (subText) {
        ctx.font = `bold ${Math.floor(12 * scale)}px Arial`;
        ctx.shadowColor = 'rgba(0,0,0,0.14)';
        ctx.shadowBlur = 2;
        ctx.shadowOffsetY = 1;
        ctx.fillStyle = disabled ? '#BDBDBD' : (c.subText || 'rgba(255,255,255,0.86)');
        ctx.fillText(subText, textX, dy + dh * 0.70);
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
    }
    
    // 禁用遮罩
    if (disabled) {
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath(); ctx.roundRect(dx, dy, dw, dh, actualR); ctx.fill();
    }
    
        ctx.restore();
}

// 🎨 胶囊形按钮（用于开始游戏等重要按钮）
function drawCapsuleButton(x, y, w, h, text, colorType = 'green') {
    ctx.save();
    const colors = { 
        green: { top: '#8BC34A', mid: '#689F38', bottom: '#558B2F', stroke: '#33691E' },
        blue: { top: '#64B5F6', mid: '#1E88E5', bottom: '#1565C0', stroke: '#0D47A1' },
        orange: { top: '#FFB74D', mid: '#FB8C00', bottom: '#EF6C00', stroke: '#E65100' },
        red: { top: '#EF5350', mid: '#E53935', bottom: '#C62828', stroke: '#B71C1C' }
    };
    const c = colors[colorType] || colors.green;
    const r = h / 2;
    
    // 阴影
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.roundRect(x + 2, y + 4, w, h, r); ctx.fill();
    
    // 主体渐变
    let grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, c.top);
    grad.addColorStop(0.4, c.mid);
    grad.addColorStop(1, c.bottom);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
    
    // ✅ [移除高光] 高光已移除（用户要求）
    
    // 边框
    ctx.lineWidth = 3;
    ctx.strokeStyle = c.stroke;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
    
    // 文字
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = "bold 22px Arial";
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 4;
    ctx.strokeText(text, x + w/2, y + h/2);
    ctx.fillStyle = '#FFF';
    ctx.fillText(text, x + w/2, y + h/2);
    
    ctx.restore();
}

// 🏷️ 精致的等级标签
function drawLevelBadge(x, y, level) {
    ctx.save();
    
    let text = `Lv.${level}`;
    ctx.font = "bold 13px Arial";
    let textW = ctx.measureText(text).width;
    let badgeW = textW + 16;
    let badgeH = 20;
    let r = badgeH / 2;
    
    // 渐变背景
    let grad = ctx.createLinearGradient(x, y, x, y + badgeH);
    grad.addColorStop(0, '#FFD54F');
    grad.addColorStop(1, '#FF8F00');
    
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(x, y, badgeW, badgeH, r); ctx.fill();
    
    // 边框
    ctx.strokeStyle = '#E65100';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    
    // 文字
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3E2723';
    ctx.fillText(text, x + badgeW/2, y + badgeH/2);
    
    ctx.restore();
    return badgeW;
}

// 旧按钮兼容
function drawStyleButton(x, y, w, h, text, colorType = 'blue', subText = '') {
    drawPrettyButton({ x, y, w, h, text, subText, colorType, r: 12 });
}

function drawComplexButton(config) {
    let { bg, x, y, w, h, icon, title, subText, scale = 1, disabled = false } = config;
    // 改用新的精致按钮
    drawPrettyButton({
        x, y, w, h, 
        text: title, 
        subText, 
        icon, 
        scale, 
        disabled,
        colorType: disabled ? 'gray' : (bg === IMG.btn_green ? 'green' : 'blue'),
        r: 18
    });
}

// 🟢 [UI v3] 严格按原型布局绘制主 HUD（ui_layout 负责缩放）
function drawUI_v3(density = 0) {
    // 🎯 Cursor UI 指令：主界面重构版（v4）
    drawUI_cursor_v4(density);
    return;

    const hud = getTopHudLayout();
    const bottom = getBottomControlsLayout();
    const icons = getRightIconLayout();

    // ===== v3 styling helpers =====
    const drawGlass = (x, y, w, h, r = 18, alpha = 0.18) => {
        ctx.save();
        // 阴影
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 4, w, h, r);
        ctx.fill();
        // 面板渐变
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, `rgba(255,255,255,${alpha})`);
        g.addColorStop(1, `rgba(0,0,0,${Math.max(0.06, alpha - 0.10)})`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fill();
        // 细描边
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
    };

    const drawPill = (x, y, w, h, r = Math.floor(h / 2), tint = 'rgba(0,0,0,0.30)') => {
        ctx.save();
        // 阴影更柔和
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 4, w, h, r);
        ctx.fill();
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, 'rgba(255,255,255,0.18)');
        g.addColorStop(1, tint); // 底部更暗一点
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fill();
        // 细描边 + 顶部高光，观感更“精致”
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // ✅ [移除高光] 顶部高光带已移除（用户要求）
        ctx.restore();
    };

    // ===== Top bar =====
    const topBar = hud.topBar;
    // 更轻一点的玻璃感：避免看起来像“整块塑料板”
    drawGlass(topBar.x, topBar.y, topBar.w, topBar.h, 22, 0.12);

    // 左侧：关卡名（天气图标已移到 Lv.x 后面）
    const levelName =
        (state.levelInfo && (state.levelInfo.name || state.levelInfo.title)) ||
        `关卡 ${Number.isFinite(state.levelIndex) ? state.levelIndex + 1 : (state.level || 1)}`;
    const levelNameX = topBar.x + 18;
    const levelNameY = topBar.y + 40;
    drawText(levelName, levelNameX, levelNameY, 20, '#FFFFFF', { align: 'left', shadow: true, stroke: true, strokeColor: 'rgba(0,0,0,0.30)', strokeWidth: 3 });
    
    // 小等级徽章（补齐左侧信息，不再留大空白）
    try { drawLevelBadge(topBar.x + 18, topBar.y + 62, state.level); } catch(e) {}

    // 🟢 顶部右侧信息胶囊：动态宽度（按文字测量），避免“比例怪/不好看”
    const drawHudInfoPill = (cfg) => {
        const {
            y,
            h,
            iconImg,
            text,
            fontSize,
            textColor,
            tint = 'rgba(0,0,0,0.32)'
        } = cfg;
        const marginRight = 14;
        const padX = Math.max(10, Math.floor(h * 0.28));
        const gap = Math.max(6, Math.floor(h * 0.22));
        const iconS = Math.min(Math.floor(h * 0.72), 24);

        ctx.save();
        ctx.font = `bold ${fontSize}px Arial`;
        const textW = Math.ceil(ctx.measureText(text).width);
        let w = padX * 2 + iconS + gap + textW;
        w = Math.min(w, Math.floor(topBar.w * 0.50)); // 防止超宽
        const x = topBar.x + topBar.w - marginRight - w;
        drawPill(x, y, w, h, 999, tint);

        // icon 圆底（更像成品 HUD）
        const cx = x + padX + iconS / 2;
        const cy = y + h / 2;
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.floor(iconS * 0.56), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        if (iconImg && iconImg.complete) {
            drawSafe(iconImg, cx - iconS / 2, cy - iconS / 2, iconS, iconS);
        }
        drawText(text, x + padX + iconS + gap, y + Math.floor(h / 2) + 1, fontSize, textColor, {
            align: 'left',
            stroke: true,
            strokeColor: 'rgba(0,0,0,0.30)',
            strokeWidth: 3
        });
        ctx.restore();
    };

    // 🟢 [任务⑬] 右侧胶囊：金币（带数值跳动动画）
    const { getHudBounceScale } = require('./ui_motion.js');
    const coinScale = getHudBounceScale('coin');
    const coinValText = `¥${Math.floor(state.money)}`;
    
    // 计算金币胶囊位置（动态宽度）
    const coinY = topBar.y + 20;
    const coinH = 28;
    ctx.save();
    ctx.font = `bold 18px Arial`;
    const textW = Math.ceil(ctx.measureText(coinValText).width);
    const padX = 10;
    const iconS = 20;
    const gap = 6;
    const coinW = padX * 2 + iconS + gap + textW;
    const coinX = topBar.x + topBar.w - 14 - coinW;
    
    // 应用缩放动画（以中心为基准）
    ctx.save();
    ctx.translate(coinX + coinW / 2, coinY + coinH / 2);
    ctx.scale(coinScale, coinScale);
    ctx.translate(-(coinX + coinW / 2), -(coinY + coinH / 2));
    
    drawHudInfoPill({
        y: coinY,
        h: coinH,
        iconImg: IMG.icon_coin,
        text: coinValText,
        fontSize: 18,
        textColor: '#FFD54F',
        tint: 'rgba(0,0,0,0.34)'
    });
    
    ctx.restore();
    ctx.restore();

    // 🟢 [任务⑨] 右侧胶囊：目标（使用统一字段）
    const targetHud = hud.target;
    let target = state.levelConfig?.moneyTarget ?? state.goalMoney ?? CONF.TARGET_MONEY;
    target = Number(target) || 0;
    const displayTarget = (target > 10000000) ? '...' : Math.floor(target);
    const targetText = `目标: ¥${displayTarget}`;
    drawHudInfoPill({
        y: targetHud.bgY,
        h: targetHud.capsuleH,
        iconImg: IMG.icon_target,
        text: targetText,
        fontSize: targetHud.fontSize,
        textColor: '#FFFFFF',
        tint: 'rgba(0,0,0,0.32)'
    });

    // ===== Right menu =====
    // 🟢 去掉“整根大柱子”，只保留悬浮按钮（更像成品 UI）
    const drawRightBtn = (rect, img, active) => {
        ctx.save();
        // 阴影
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath();
        ctx.roundRect(rect.x + 2, rect.y + 4, rect.w, rect.h, 16);
        ctx.fill();
        // 按钮面
        const g = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
        g.addColorStop(0, active ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.14)');
        g.addColorStop(1, active ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.28)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 16);
        ctx.fill();
        ctx.strokeStyle = active ? 'rgba(255,215,0,0.35)' : 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1;
        ctx.stroke();
        if (img && img.complete) {
            // 图标占比更大一点
            const pad = Math.max(4, Math.floor(rect.w * 0.10));
            drawSafe(img, rect.x + pad, rect.y + pad, rect.w - pad * 2, rect.h - pad * 2);
        }
        ctx.restore();
    };
    drawRightBtn(icons.barn, IMG.icon_barn || null, !!state.showBarn);
    drawRightBtn(icons.shop, IMG.icon_shop || null, state.scene === 'shop');
    drawRightBtn(icons.task, IMG.icon_quest || null, !!state.showQuests);
    drawRightBtn(icons.pause, IMG.icon_pause || null, state.scene === 'paused');
    drawRightBtn(icons.settings, IMG.icon_settings || null, false);

    // ===== Bottom: density =====
    const densityBar = bottom.density;
    // 🟢 [修复] 移除重复的背景绘制，只绘制内部轨道
    ctx.save();

    const leftIconW = (IMG.icon_density && IMG.icon_density.complete) ? Math.min(28, Math.floor(densityBar.h * 0.8)) : 0;
    if (leftIconW) {
        drawSafe(IMG.icon_density, densityBar.x + 10, densityBar.y + Math.floor((densityBar.h - leftIconW) / 2), leftIconW, leftIconW);
    }
    const barX = densityBar.x + 10 + (leftIconW ? (leftIconW + 8) : 0);
    const barY = densityBar.y + Math.floor(densityBar.h * 0.28);
    const barH = Math.max(6, Math.floor(densityBar.h * 0.44));
    const barW = densityBar.x + densityBar.w - 10 - barX;

    // 背景轨道（只绘制一次）
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, Math.floor(barH / 2));
    ctx.fill();

    const ratio = Math.max(0, Math.min(1, density));
    const fillW = Math.max(barH, Math.floor(barW * ratio));
    
    // 🌸 [生态共鸣] 检测密度是否在完美区间（40%-60%）
    const isPerfectDensity = density >= 0.4 && density <= 0.6;
    const harmonyTimer = state.harmonyTimer || 0;
    const threshold = CONF.HARMONY_DURATION || 900;
    const progressRatio = Math.min(1, harmonyTimer / threshold);
    
    // 贴一层"浮萍纹理"（有就用，没有就退回纯色）
    const tex = (density > 1.0) ? IMG.duckweed_overflow : (density > 0.72 ? IMG.duckweed_dense : IMG.duckweed_normal);
    if (tex && tex.complete) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(barX, barY, fillW, barH, Math.floor(barH / 2));
        ctx.clip();
        ctx.globalAlpha = 0.55;
        ctx.drawImage(tex, barX, barY - Math.floor(barH * 0.9), Math.max(fillW, barH * 2.2), barH * 2.8);
        ctx.globalAlpha = 1;
        ctx.restore();
        // 🌸 [生态共鸣] 完美密度时使用金色渐变
        if (isPerfectDensity) {
            const t = (state.frameCount || 0) * 0.1;
            const glowIntensity = 0.6 + 0.4 * Math.sin(t); // 闪烁效果
            const fg = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
            fg.addColorStop(0, `rgba(255, 215, 0, ${0.7 * glowIntensity})`);
            fg.addColorStop(1, `rgba(255, 193, 7, ${0.5 * glowIntensity})`);
            ctx.fillStyle = fg;
        } else {
            // 再叠一层柔和渐变，保证读数清晰
            const fg = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
            fg.addColorStop(0, 'rgba(129,199,132,0.50)');
            fg.addColorStop(1, 'rgba(56,142,60,0.35)');
            ctx.fillStyle = fg;
        }
        ctx.beginPath();
        ctx.roundRect(barX, barY, fillW, barH, Math.floor(barH / 2));
        ctx.fill();
    } else {
        // 🌸 [生态共鸣] 完美密度时使用金色
        let fillColor;
        if (isPerfectDensity) {
            const t = (state.frameCount || 0) * 0.1;
            const glowIntensity = 0.7 + 0.3 * Math.sin(t); // 闪烁效果
            const r = Math.floor(255 * glowIntensity);
            const g = Math.floor(193 * glowIntensity);
            fillColor = `rgb(${r}, ${g}, 0)`;
        } else {
            fillColor = density > 0.9 ? '#FF7043' : (density > 0.7 ? '#FFD54F' : '#66BB6A');
        }
        ctx.fillStyle = fillColor;
        ctx.beginPath();
        ctx.roundRect(barX, barY, fillW, barH, Math.floor(barH / 2));
        ctx.fill();
    }
    
    // 🌸 [生态共鸣] 在密度条上方显示连击提示（当密度在完美区间时）
    if (isPerfectDensity && harmonyTimer > 0) {
        const seconds = Math.floor(harmonyTimer / 60);
        const textY = barY - 18;
        ctx.font = '11px Arial';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFD700';
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 2;
        ctx.strokeText(`完美生态 ${seconds}s...`, barX, textY);
        ctx.fillText(`完美生态 ${seconds}s...`, barX, textY);
    }

    // 右侧告警图标（放在条内，不溢出屏幕）
    const rightIcon = density > 1.0 ? IMG.icon_overflow : (density > 0.9 ? IMG.icon_warning : null);
    if (rightIcon && rightIcon.complete) {
        const s = Math.min(24, Math.floor(densityBar.h * 0.7));
        drawSafe(rightIcon, densityBar.x + densityBar.w - s - 8, densityBar.y + Math.floor((densityBar.h - s) / 2), s, s);
    }
    // 百分比（右对齐）
    const pct = Math.round(density * 100);
    drawText(`${pct}%`, densityBar.x + densityBar.w - 18, densityBar.y + Math.floor(densityBar.h / 2) + 1, 12, '#FFFFFF', { align: 'right', stroke: true, strokeColor: 'rgba(0,0,0,0.30)', strokeWidth: 3 });
    ctx.restore();

    // ===== Bottom: env capsule =====
    const capsule = bottom.envCapsule;
    drawPill(capsule.x, capsule.y, capsule.w, capsule.h, 14, 'rgba(0,0,0,0.28)');
    ctx.save();
    const envBottom = state.env || {};
    // 左侧：环境图标；右侧：太阳滑条（嵌入，减少底部占位）
    let iconXBottom = capsule.x + 10;
    const iconSizeBottom = Math.min(22, Math.floor(capsule.h * 0.70));
    const iconGap = 6;
    const pushIcon = (img) => {
        if (img && img.complete) {
            drawSafe(img, iconXBottom, capsule.y + Math.floor((capsule.h - iconSizeBottom) / 2), iconSizeBottom, iconSizeBottom);
            iconXBottom += iconSizeBottom + iconGap;
        }
    };
    pushIcon(envBottom.timeOfDay === 'night' ? IMG.icon_night : IMG.icon_day);
    // 🟢 [修复天气图标] 优先使用 weatherOverlay（独立配置的天气覆盖层），否则使用 weather
    let weatherTypeBottom = envBottom.weatherOverlay !== undefined && envBottom.weatherOverlay !== null ? envBottom.weatherOverlay : envBottom.weather;
    if (weatherTypeBottom === 'cold' || weatherTypeBottom === 'snow') pushIcon(IMG.icon_cold);
    else if (weatherTypeBottom === 'heat' || weatherTypeBottom === 'drought') pushIcon(IMG.icon_heat);
    else if (weatherTypeBottom === 'fog') pushIcon(IMG.icon_fog);
    else if (weatherTypeBottom === 'rain') pushIcon(IMG.icon_rain || IMG.icon_fog);  // 如果没有rain图标，使用fog图标
    if (envBottom.water === 'polluted') pushIcon(IMG.icon_polluted);

    // 太阳滑条（占用剩余空间）
    const sun = bottom.sun;
    const trackX = Math.max(iconXBottom + 4, capsule.x + Math.floor(capsule.w * 0.45));
    const trackW = capsule.x + capsule.w - 10 - trackX;
    const trackH = Math.max(8, Math.floor(capsule.h * 0.34));
    const trackY = capsule.y + Math.floor((capsule.h - trackH) / 2);
    // 轨道
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(trackX, trackY, trackW, trackH, Math.floor(trackH / 2));
    ctx.fill();
    // 填充
    const fillGrad = ctx.createLinearGradient(trackX, trackY, trackX + trackW, trackY);
    fillGrad.addColorStop(0, 'rgba(255,235,59,0.45)');
    fillGrad.addColorStop(1, 'rgba(255,152,0,0.32)');
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.roundRect(trackX, trackY, Math.max(trackH, trackW * (state.sunlight / 100)), trackH, Math.floor(trackH / 2));
    ctx.fill();
    // knob
    const knobX = trackX + (trackW) * (state.sunlight / 100);
    const knobS = Math.min(24, Math.floor(capsule.h * 0.70));
    if (IMG.icon_sun && IMG.icon_sun.complete) {
        drawSafe(IMG.icon_sun, knobX - Math.floor(knobS / 2), capsule.y + Math.floor((capsule.h - knobS) / 2), knobS, knobS);
    }
    ctx.restore();

    // ===== Bottom: event bar =====
    const eventBar = bottom.eventBar;
    drawPill(eventBar.x, eventBar.y, eventBar.w, eventBar.h, 16, 'rgba(0,0,0,0.26)');
    ctx.save();
    let eventText = '—';
    if (state.event && state.event.active && state.event.type) {
        const remainingTime = Math.ceil(state.event.timer / 60);
        eventText = `${state.event.type} (${remainingTime}s)`;
    } else {
        eventText = '环境稳定';
    }
    // 左侧小图标（有就画）
    if (IMG.icon_refresh && IMG.icon_refresh.complete) {
        const s = Math.min(20, Math.floor(eventBar.h * 0.65));
        drawSafe(IMG.icon_refresh, eventBar.x + 12, eventBar.y + Math.floor((eventBar.h - s) / 2), s, s);
        drawText(eventText, eventBar.x + 12 + s + 10, eventBar.y + Math.floor(eventBar.h / 2) + 1, 14, '#FFFFFF', { align: 'left', stroke: true, strokeColor: 'rgba(0,0,0,0.30)', strokeWidth: 3 });
    } else {
        drawText(eventText, eventBar.x + 18, eventBar.y + Math.floor(eventBar.h / 2) + 1, 14, '#FFFFFF', { align: 'left', stroke: true, strokeColor: 'rgba(0,0,0,0.30)', strokeWidth: 3 });
    }
    ctx.restore();

    // ===== Bottom: quick buy =====
    const buyDuck = bottom.buyDuck;
    const shop = bottom.shop;
    const cost = Number(state.duckPrice ?? CONF.DUCK_COST ?? 5);
    // 复用已有“精致按钮”渲染（观感直接提升一档）
    drawPrettyButton({
        x: buyDuck.x, y: buyDuck.y, w: buyDuck.w, h: buyDuck.h,
        text: '买鸭子',
        subText: `¥${Math.floor(cost)}`,
        icon: IMG.icon_barn,
        colorType: 'green',
        scale: 1,
        disabled: state.money < cost,
        r: Math.floor(buyDuck.h / 2)
    });
    drawPrettyButton({
        x: shop.x, y: shop.y, w: shop.w, h: shop.h,
        text: '商店',
        subText: '道具/升级',
        icon: IMG.icon_shop,
        colorType: 'blue',
        scale: 1,
        disabled: false,
        r: Math.floor(shop.h / 2)
    });
}

// 🎯 Cursor UI 指令：主界面 HUD（信息层级/主操作聚焦/风险反馈）
function drawUI_cursor_v4(density = 0) {
    const hud = getTopHudLayout();
    const bottom = getBottomControlsLayout();
    const right = getRightIconLayout();
    const env = state.env || {};
    
    // 🛑 [生态健康] 统一声明生态状态变量（避免重复声明）
    const ecoDensity = state.ecoDensity !== undefined ? state.ecoDensity : 0.5;
    const ecoStatus = state.ecoStatus || 'normal';

    const drawCard = (r) => {
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.roundRect(r.x, r.y, r.w, r.h, r.r || 16);
        ctx.fill();
        ctx.restore();
    };

    // 🟢 [批次F] 右侧按钮轻“去整齐化”：视觉偏移不影响触控
    const hash = (s) => {
        let h = 0;
        for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
        return h;
    };
    const jitterY = (key) => {
        state._uiJitter = state._uiJitter || {};
        if (state._uiJitter[key] === undefined) {
            const v = Math.abs(hash(key)) % 9; // 0..8
            state._uiJitter[key] = v - 4; // -4..+4
        }
        return state._uiJitter[key];
    };

    const drawCircleBtn = (rect, img) => {
        // 🟢 [细修] 图标严格居中 + 阴影更浅
        const cx = Math.round(rect.x + rect.w / 2);
        const cy = Math.round(rect.y + rect.h / 2);
        const radius = rect.w / 2;
        ctx.save();
        // 🟢 [批次F] 微弱投影，让按钮在水面上“浮起来”
        ctx.fillStyle = 'rgba(0,0,0,0.10)';
        ctx.beginPath();
        ctx.arc(cx + 1, cy + 2, radius, 0, Math.PI * 2);
        ctx.fill();

        // 按钮本体（玻璃渐变）
        const bg = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
        bg.addColorStop(0, 'rgba(255,255,255,0.18)');
        bg.addColorStop(1, 'rgba(0,0,0,0.22)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        // ✅ [移除高光] 上缘高光已移除（用户要求）

        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1;
        ctx.stroke();
        if (img && img.complete) {
            const s = Math.floor(rect.w * 0.56);
            // ✅ [修复对齐] 图标下移2px，圆形背景不变
            drawSafe(img, Math.round(cx - s / 2), Math.round(cy - s / 2 + 2), s, s);
        }
        ctx.restore();
    };

    // ===== Top (120px safe area) =====
    // 🟢 顶部共用一整块更通透的玻璃背景（减少"分块丑"）
    // ✅ [优化内边距] 底部增加内边距，避免紧凑
    const topX = 20;
    const topY = hud.topBar.y + 20;
    const topW = screenWidth - 40;
    const topH = 86; // 🟢 顶部背景高度增加6px：从80改为86
    const bottomPadding = 8; // 底部内边距
    ctx.save();
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.roundRect(topX + 2, topY + 6, topW, topH, 18); // 🟢 阴影高度随topH增加6px
    ctx.fill();
    // glass
    const tg = ctx.createLinearGradient(topX, topY, topX, topY + topH);
    tg.addColorStop(0, 'rgba(255,255,255,0.10)');
    tg.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.roundRect(topX, topY, topW, topH, 18);
    ctx.fill();
    // ✅ [移除高光] 顶部HUD高光已移除（用户要求）
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // 🟢 左侧：玩家头像和昵称（替代关卡名）
    const avatarSize = 25; // 🟢 头像大小：从28px改为25px
    const avatarX = topX + 18;
    const avatarY = topY + 11; // 🟢 头像上移5px：从16改为11
    
    // 绘制头像（圆形）
    ctx.save();
    // 白色边框
    ctx.beginPath();
    ctx.arc(avatarX + avatarSize/2, avatarY + avatarSize/2, avatarSize/2 + 1, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    // 裁剪为圆形
    ctx.beginPath();
    ctx.arc(avatarX + avatarSize/2, avatarY + avatarSize/2, avatarSize/2, 0, Math.PI * 2);
    ctx.clip();
    
    let avatarDrawn = false;
    if (state.avatarUrl) {
        try {
            let img = getAvatarImage(state.avatarUrl);
            if (img && img.complete) {
                ctx.drawImage(img, avatarX, avatarY, avatarSize, avatarSize);
                avatarDrawn = true;
            }
        } catch(e) {
            console.warn('[render] 头像加载失败:', e);
        }
    }
    
    // 如果没有头像，使用默认图标
    if (!avatarDrawn) {
        if (IMG.avatar && IMG.avatar.complete) {
            ctx.drawImage(IMG.avatar, avatarX, avatarY, avatarSize, avatarSize);
        } else {
            ctx.fillStyle = '#E0E0E0';
            ctx.fill();
            // 绘制默认头像图标
            ctx.fillStyle = '#9E9E9E';
            ctx.font = `${Math.floor(avatarSize * 0.6)}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('👤', avatarX + avatarSize/2, avatarY + avatarSize/2);
        }
    }
    ctx.restore();
    
    // 绘制昵称（在头像右侧）
    const nameX = avatarX + avatarSize + 8;
    const nameY = avatarY + avatarSize/2 - 2; // 🟢 昵称上移2px
    const playerName = state.playerName || "游客";
    drawText(playerName, nameX, nameY, 16, '#FFFFFF', {
        align: 'left',
        stroke: true,
        strokeColor: 'rgba(0,0,0,0.30)',
        strokeWidth: 2
    });

    // 🟢 [事件/天气可感知化] 环境状态胶囊（在关卡名下方）
    const { drawEnvCapsule } = require('./ui_weather.js');
    drawEnvCapsule();
    
    // 🎨 [深度UI优化] 绘制情报带 (Ticker) - 在顶部栏下方
    drawTickerUI();
    
    // Lv 标签（保留在环境胶囊下方）
    const subY = topY + 52; // 🟢 上移3px：从55改为52
    const lvText = `Lv.${state.level || 1}`;
    drawText(lvText, topX + 18, subY, 15, 'rgba(255,255,255,0.82)', {
        align: 'left',
        stroke: true,
        strokeColor: 'rgba(0,0,0,0.25)',
        strokeWidth: 2
    });
    
    // 🟢 [修复天气图标位置] 天气图标放在 Lv.x 后面
    // 🟢 [修复] 重用已有的 env 变量（已在函数开头声明）
    // 🟢 [修复天气图标] 优先使用 weatherOverlay（独立配置的天气覆盖层），否则使用 weather
    let weatherType = env.weatherOverlay !== undefined && env.weatherOverlay !== null ? env.weatherOverlay : env.weather;
    let weatherIcon = null;
    if (env.water === 'polluted') {
        weatherIcon = IMG.icon_polluted;
    } else if (weatherType === 'cold' || weatherType === 'snow') {
        weatherIcon = IMG.icon_cold;
    } else if (weatherType === 'heat' || weatherType === 'drought') {
        weatherIcon = IMG.icon_heat;
    } else if (weatherType === 'fog') {
        weatherIcon = IMG.icon_fog;
    } else if (weatherType === 'rain') {
        weatherIcon = IMG.icon_rain || IMG.icon_fog;  // 如果没有rain图标，使用fog图标
    } else if (env.timeOfDay === 'night') {
        weatherIcon = IMG.icon_night;
    } else {
        weatherIcon = IMG.icon_day;
    }
    
    // 计算 Lv.x 文本宽度，在后面绘制天气图标
    ctx.save();
    ctx.font = '15px Arial';
    ctx.textAlign = 'left';
    const lvTextWidth = ctx.measureText(lvText).width;
    const weatherIconSize = 18;
    const weatherIconX = topX + 18 + lvTextWidth + 8;
    const weatherIconY = subY - weatherIconSize / 2;
    if (weatherIcon && weatherIcon.complete) {
        drawSafe(weatherIcon, weatherIconX, weatherIconY, weatherIconSize, weatherIconSize);
    }
    ctx.restore();

    // 行情（上涨/下跌/平稳）
    const trend = state.market?.trend || 'normal';
    const trendIcon = trend === 'boom' ? IMG.icon_market_up : (trend === 'slump' ? IMG.icon_market_down : IMG.icon_market_flat);
    const trendX = topX + 18 + 22 + 62;
    if (trendIcon && trendIcon.complete) {
        drawSafe(trendIcon, trendX, subY - 10, 18, 18);
    }
    const trendLabel = trend === 'boom' ? '上涨' : (trend === 'slump' ? '下跌' : '平稳');
    const mul = Number(state.market?.multiplier || 1.0);
    drawText(`行情 ${trendLabel} ×${mul.toFixed(2)}`, trendX + 22, subY, 13, 'rgba(255,255,255,0.70)', { align: 'left', stroke: true, strokeColor: 'rgba(0,0,0,0.18)', strokeWidth: 2 });

    // 右侧：金币/目标（icon 在数字前面，右对齐）
    const tx = topX + topW - 18;
    const row1Y = topY + 20; // 🟢 上移3px：从23改为20
    const row2Y = topY + 55; // 🟢 上移3px：从58改为55
    const coinText = `¥${state.money.toFixed(2)}`; // 保留2位小数
    // 🟢 [任务⑨] 使用统一的目标字段
    let target = state.levelConfig?.moneyTarget ?? state.goalMoney ?? CONF.TARGET_MONEY;
    target = Number(target) || 0;
    
    // ✅ [关卡目标显示] 显示净利润进度（12/150格式）
    const income = Number.isFinite(state.runIncome) ? state.runIncome : 0;
    const expense = Number.isFinite(state.runExpense) ? state.runExpense : 0;
    const netProfit = Math.max(0, income - expense); // 净利润不能为负
    const targetText = `${Math.floor(netProfit)}/${Math.floor(target)}`; // 12/150格式

    const drawIconNumberRight = (icon, text, y, fontSize, color, scale = 1.0) => {
        ctx.save();
        // 🟢 [任务⑬] 应用缩放动画
        ctx.translate(tx, y);
        ctx.scale(scale, scale);
        ctx.translate(-tx, -y);
        
        ctx.font = `900 ${fontSize}px Arial`;
        const w = Math.ceil(ctx.measureText(text).width);
        const iconS = 18;
        const gap = 6;
        const iconX = tx - w - gap - iconS;
        if (icon && icon.complete) drawSafe(icon, iconX, y - iconS / 2 - 3, iconS, iconS); // 图标上移3px
        drawText(text, tx, y, fontSize, color, { align: 'right', stroke: true, strokeColor: 'rgba(0,0,0,0.24)', strokeWidth: 2 });
        ctx.restore();
    };
    
    // 🟢 [任务⑬] 金币显示（带数值跳动动画）
    const { getHudBounceScale } = require('./ui_motion.js');
    const coinScale = getHudBounceScale('coin');
    
    // 🟢 [任务⑮] 破产警告视觉反馈：金币闪烁 + 倒计时
    let coinColor = '#FFD54F';
    let coinAlpha = 1.0;
    if (state.bankruptWarning && state.bankruptWarning.active) {
        const t = state.frameCount || 0;
        const blink = Math.sin(t * 0.4) > 0; // 快速闪烁
        coinColor = blink ? '#F44336' : '#FFD54F';
        coinAlpha = blink ? 0.7 : 1.0;
        
        // 显示倒计时
        const elapsed = (state.frameCount - state.bankruptWarning.startTime) / 60;
        const remaining = Math.max(0, 8 - elapsed);
        const countdownText = `⚠️ ${remaining.toFixed(1)}s`;
        ctx.save();
        ctx.globalAlpha = blink ? 0.9 : 0.7;
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#F44336';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.strokeText(countdownText, tx, row1Y - 20);
        ctx.fillText(countdownText, tx, row1Y - 20);
        ctx.restore();
    }
    
    ctx.save();
    ctx.globalAlpha = coinAlpha;
    drawIconNumberRight(IMG.icon_coin, coinText, row1Y, 21, coinColor, coinScale); // 字号缩小1号（22→21）
    ctx.restore();
    
    // 🎨 [深度UI优化] 现金流速指示器 - 在金币旁边显示
    const { getCashFlow } = require('./economy.js');
    const cashFlow = getCashFlow();
    if (Math.abs(cashFlow) > 0.1) {
        ctx.save();
        const flowX = tx - 100; // 金币左侧100px
        const flowY = row1Y;
        const flowText = cashFlow > 0 ? `▲ +¥${cashFlow.toFixed(1)}/s` : `▼ -¥${Math.abs(cashFlow).toFixed(1)}/s`;
        const flowColor = cashFlow > 0 ? '#4CAF50' : '#F44336';
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = flowColor;
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 2;
        ctx.strokeText(flowText, flowX, flowY);
        ctx.fillText(flowText, flowX, flowY);
        ctx.restore();
    }
    
    drawIconNumberRight(IMG.icon_target, targetText, row2Y, 16, 'rgba(255,255,255,0.80)', 1.0);

    // ✅ [关卡目标显示] 目标进度条基于净利润（与目标显示同步）
    if (target > 0) {
        const p = Math.max(0, Math.min(1, netProfit / target)); // 使用净利润而不是总金额
        const pw = 120;
        const ph = 6;
        const px = tx - pw;
        const py = row2Y + 10; // 上移：不贴底
        ctx.save();
        const t = state.frameCount || 0;
        const breathe = 0.46 + 0.08 * Math.sin(t * 0.08);
        ctx.globalAlpha = breathe;
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 3); ctx.fill();
        ctx.globalAlpha = 0.78 + 0.10 * Math.sin(t * 0.08 + 1.2);
        const pg = ctx.createLinearGradient(px, py, px + pw, py);
        pg.addColorStop(0, 'rgba(255,213,79,0.88)');
        pg.addColorStop(1, 'rgba(255,167,38,0.78)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.roundRect(px, py, Math.max(ph, Math.floor(pw * p)), ph, 3); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.restore();
    }

    // ===== Right icons (C1) =====
    const iconForSupply = IMG.icon_shop || IMG.icon_bag || null;
    drawCircleBtn({ ...right.barn, y: right.barn.y + jitterY('barn') }, IMG.icon_barn || null);
    drawCircleBtn({ ...right.supply, y: right.supply.y + jitterY('supply') }, iconForSupply);
    drawCircleBtn({ ...right.warehouse, y: right.warehouse.y + jitterY('warehouse') }, IMG.icon_warehouse || null);
    
    // 📱 [智能急单系统] 在仓库按钮旁边绘制急单提示图标
    const orders = state.orders || [];
    const hasActiveFlashOrder = orders.some(order => {
        if (!order.isFlash) return false;
        const expiresAt = order.expiresAt || 0;
        return state.frameCount < expiresAt; // 未过期
    });
    if (hasActiveFlashOrder) {
        const warehouseRect = right.warehouse;
        const flashIconSize = 24;
        const flashIconX = warehouseRect.x - flashIconSize - 8; // 在仓库按钮左侧
        const flashIconY = warehouseRect.y + warehouseRect.h / 2 - flashIconSize / 2;
        
        // 缩放动画（使用Math.sin模拟震动）
        const t = state.frameCount || 0;
        const scale = 1.0 + 0.15 * Math.sin(t * 0.2); // 跳动效果
        
        ctx.save();
        ctx.translate(flashIconX + flashIconSize / 2, flashIconY + flashIconSize / 2);
        ctx.scale(scale, scale);
        ctx.translate(-flashIconSize / 2, -flashIconSize / 2);
        
        // 绘制橙红色背景（圆形）
        ctx.fillStyle = '#FF6B35'; // 醒目的橙红色
        ctx.beginPath();
        ctx.arc(flashIconSize / 2, flashIconSize / 2, flashIconSize / 2, 0, Math.PI * 2);
        ctx.fill();
        
        // 绘制白色边框
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 绘制叹号图标
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `bold ${flashIconSize * 0.7}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', flashIconSize / 2, flashIconSize / 2);
        
        ctx.restore();
    }
    
    drawCircleBtn({ ...right.quest, y: right.quest.y + jitterY('quest') }, IMG.icon_quest || null);
    drawCircleBtn({ ...right.settings, y: right.settings.y + jitterY('settings') }, IMG.icon_settings || null);

    // ===== Tips Marquee (跑马灯提示) =====
    const { drawTipsMarquee } = require('./ui_tips.js');
    drawTipsMarquee();

    // 🛑 [底部双行显示] 阳光调节和生态健康两行清晰显示
    const bar = bottom.combinedBar;
    const barW = bar.w;
    const barH = 50; // 两行高度
    const barX = bar.x;
    const barY = bar.y - 15; // 稍微上移，为两行留出空间
    const rowH = 22; // 每行高度
    const rowGap = 6; // 行间距
    const r = 8; // 圆角
    
    ctx.save();
    
    // 🛑 [背景优化] 单层背景，增加高度和内边距
    const padding = 8; // 上下内边距
    const actualBarH = barH + padding * 2; // 实际背景高度
    const actualBarY = barY - padding; // 背景起始位置（向上扩展）
    const hudBg = ctx.createLinearGradient(barX, actualBarY, barX, actualBarY + actualBarH);
    hudBg.addColorStop(0, 'rgba(255,255,255,0.18)');
    hudBg.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = hudBg;
    ctx.beginPath();
    ctx.roundRect(barX, actualBarY, barW, actualBarH, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    
    const iconSize = 18; // 图标大小
    const trackH = 8; // 进度条高度
    const valueW = 45; // 右侧百分比数值宽度
    
    // ===== 第一行：阳光调节 =====
    const sunRowY = barY + padding + 8; // 考虑内边距
    const sunVal = Math.max(0, Math.min(100, Number(state.sunlight) || 0));
    
    // 图标：根据白天/黑夜显示太阳或月亮
    const isNight = state.isNight || (env.timeOfDay === 'night');
    const sunIcon = isNight ? (IMG.icon_night || IMG.icon_sun) : (IMG.icon_sun || IMG.icon_day);
    if (sunIcon && sunIcon.complete) {
        drawSafe(sunIcon, barX + 10, sunRowY - iconSize / 2, iconSize, iconSize);
    }
    
    // 标签
    ctx.font = 'bold 13px Arial';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    const label1X = barX + iconSize + 12;
    const label1Text = '阳光调节：';
    ctx.strokeText(label1Text, label1X, sunRowY);
    ctx.fillText(label1Text, label1X, sunRowY);
    
    // 计算标签文字宽度，进度条从标签后开始
    const label1W = ctx.measureText(label1Text).width;
    const track1X = label1X + label1W + 12; // 标签后12px间距
    const track1W = barW - (track1X - barX) - valueW - 10; // 减去右侧数值和间距
    
    // 进度条背景
    const track1Y = sunRowY - trackH / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath();
    ctx.roundRect(track1X, track1Y, track1W, trackH, trackH / 2);
    ctx.fill();
    
    // 进度条填充
    const fill1W = Math.max(trackH, Math.floor(track1W * (sunVal / 100)));
    const sg = ctx.createLinearGradient(track1X, track1Y, track1X + track1W, track1Y);
    sg.addColorStop(0, 'rgba(255,235,59,0.75)');
    sg.addColorStop(1, 'rgba(255,152,0,0.65)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.roundRect(track1X, track1Y, fill1W, trackH, trackH / 2);
    ctx.fill();
    
    // 滑块
    const knob1X = track1X + track1W * (sunVal / 100);
    ctx.fillStyle = 'rgba(255,255,255,0.90)';
    ctx.beginPath();
    ctx.arc(knob1X, track1Y + trackH / 2, 6, 0, Math.PI * 2);
    ctx.fill();
    
    // 数值
    ctx.font = '12px Arial';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.90)';
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1.5;
    ctx.strokeText(`${Math.round(sunVal)}%`, barX + barW - 10, sunRowY);
    ctx.fillText(`${Math.round(sunVal)}%`, barX + barW - 10, sunRowY);
    
    // ===== 第二行：生态健康 =====
    const ecoRowY = barY + padding + rowH + rowGap + 8; // 考虑内边距
    // ecoDensity 和 ecoStatus 已在函数开头声明
    
    // 图标：根据生态状态显示不同图标
    let ecoIcon = null;
    if (ecoDensity < 0.15) {
        // 警告：极度贫瘠
        ecoIcon = IMG.icon_overflow || IMG.icon_warning;
    } else if (ecoDensity > 0.85) {
        // 提醒：污染
        ecoIcon = IMG.icon_warning;
    } else {
        // 健康：正常
        ecoIcon = IMG.icon_density;
    }
    if (ecoIcon && ecoIcon.complete) {
        drawSafe(ecoIcon, barX + 10, ecoRowY - iconSize / 2, iconSize, iconSize);
    }
    
    // 标签
    ctx.font = 'bold 13px Arial';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    const label2X = barX + iconSize + 12;
    const label2Text = '生态健康：';
    ctx.strokeText(label2Text, label2X, ecoRowY);
    ctx.fillText(label2Text, label2X, ecoRowY);
    
    // 计算标签文字宽度，进度条从标签后开始
    const label2W = ctx.measureText(label2Text).width;
    const track2X = label2X + label2W + 12; // 标签后12px间距
    const track2W = barW - (track2X - barX) - valueW - 10; // 减去右侧数值和间距
    
    // 🛑 [生态健康条] 使用右上角的样式（颜色分区+分段填充）
    const track2Y = ecoRowY - trackH / 2;
    const ecoBarR = 4;
    const redZone = 0.15;  // 0-15%: 红色（贫瘠）
    const greenZone = 0.85; // 15-85%: 绿色（健康）
    
    ctx.save();
    
    // 背景（深灰色）
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.roundRect(track2X, track2Y, track2W, trackH, ecoBarR);
    ctx.fill();
    
    // 绘制颜色分区背景（作为参考区域）
    // 红色区域（0-15%）
    const redW = track2W * redZone;
    const redGrad = ctx.createLinearGradient(track2X, track2Y, track2X + redW, track2Y);
    redGrad.addColorStop(0, 'rgba(244, 67, 54, 0.4)');
    redGrad.addColorStop(1, 'rgba(198, 40, 40, 0.4)');
    ctx.fillStyle = redGrad;
    ctx.beginPath();
    ctx.roundRect(track2X, track2Y, redW, trackH, 0);
    ctx.fill();
    
    // 绿色区域（15-85%）
    const greenStart = track2X + redW;
    const greenW = track2W * (greenZone - redZone);
    const greenGrad = ctx.createLinearGradient(greenStart, track2Y, greenStart + greenW, track2Y);
    greenGrad.addColorStop(0, 'rgba(76, 175, 80, 0.4)');
    greenGrad.addColorStop(1, 'rgba(46, 125, 50, 0.4)');
    ctx.fillStyle = greenGrad;
    ctx.beginPath();
    ctx.roundRect(greenStart, track2Y, greenW, trackH, 0);
    ctx.fill();
    
    // 紫色区域（85%+）
    const purpleStart = track2X + track2W * greenZone;
    const purpleW = track2W * (1.0 - greenZone);
    const purpleGrad = ctx.createLinearGradient(purpleStart, track2Y, purpleStart + purpleW, track2Y);
    purpleGrad.addColorStop(0, 'rgba(156, 39, 176, 0.4)');
    purpleGrad.addColorStop(1, 'rgba(106, 27, 154, 0.4)');
    ctx.fillStyle = purpleGrad;
    ctx.beginPath();
    ctx.roundRect(purpleStart, track2Y, purpleW, trackH, 0);
    ctx.fill();
    
    // 绘制填充部分（当前密度，从0到当前位置）- 分段填充
    const fillW = track2W * Math.min(1.0, ecoDensity);
    if (ecoDensity > 0) {
        // 红色区域填充（0-15%或到当前密度，取较小值）
        if (ecoDensity <= redZone) {
            const redFillW = fillW;
            const redFillGrad = ctx.createLinearGradient(track2X, track2Y, track2X + redFillW, track2Y);
            redFillGrad.addColorStop(0, '#F44336');
            redFillGrad.addColorStop(1, '#C62828');
            ctx.fillStyle = redFillGrad;
            ctx.beginPath();
            ctx.roundRect(track2X, track2Y, redFillW, trackH, ecoBarR);
            ctx.fill();
        } else {
            // 填充完整的红色区域
            const redFillGrad = ctx.createLinearGradient(track2X, track2Y, track2X + redW, track2Y);
            redFillGrad.addColorStop(0, '#F44336');
            redFillGrad.addColorStop(1, '#C62828');
            ctx.fillStyle = redFillGrad;
            ctx.beginPath();
            ctx.roundRect(track2X, track2Y, redW, trackH, ecoBarR);
            ctx.fill();
            
            if (ecoDensity <= greenZone) {
                // 填充绿色区域（从15%到当前密度）
                const greenFillW = fillW - redW;
                const greenFillGrad = ctx.createLinearGradient(greenStart, track2Y, greenStart + greenFillW, track2Y);
                greenFillGrad.addColorStop(0, '#66BB6A');
                greenFillGrad.addColorStop(1, '#4CAF50');
                ctx.fillStyle = greenFillGrad;
                ctx.beginPath();
                ctx.roundRect(greenStart, track2Y, greenFillW, trackH, 0);
                ctx.fill();
            } else {
                // 填充完整的绿色区域
                const greenFillGrad = ctx.createLinearGradient(greenStart, track2Y, greenStart + greenW, track2Y);
                greenFillGrad.addColorStop(0, '#66BB6A');
                greenFillGrad.addColorStop(1, '#4CAF50');
                ctx.fillStyle = greenFillGrad;
                ctx.beginPath();
                ctx.roundRect(greenStart, track2Y, greenW, trackH, 0);
                ctx.fill();
                
                // 填充紫色区域（从85%到当前密度）
                const purpleFillW = fillW - track2W * greenZone;
                const purpleFillGrad = ctx.createLinearGradient(purpleStart, track2Y, purpleStart + purpleFillW, track2Y);
                purpleFillGrad.addColorStop(0, '#AB47BC');
                purpleFillGrad.addColorStop(1, '#9C27B0');
                ctx.fillStyle = purpleFillGrad;
                ctx.beginPath();
                ctx.roundRect(purpleStart, track2Y, purpleFillW, trackH, 0);
                ctx.fill();
            }
        }
    }
    
    // 绘制刻度线（在15%和85%位置）
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    // 15%刻度
    ctx.beginPath();
    ctx.moveTo(track2X + redW, track2Y);
    ctx.lineTo(track2X + redW, track2Y + trackH);
    ctx.stroke();
    // 85%刻度
    ctx.beginPath();
    ctx.moveTo(track2X + track2W * greenZone, track2Y);
    ctx.lineTo(track2X + track2W * greenZone, track2Y + trackH);
    ctx.stroke();
    
    // 绘制当前密度指针（三角形，在条上方）
    const pointer2X = track2X + fillW;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pointer2X, track2Y - 2);
    ctx.lineTo(pointer2X - 4, track2Y - 7);
    ctx.lineTo(pointer2X + 4, track2Y - 7);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    
    // 🛑 红色区域时边框发红光警示
    if (ecoStatus === 'scarcity') {
        const t = state.frameCount || 0;
        const glowIntensity = 0.6 + 0.4 * Math.sin(t * 0.3); // 闪烁效果
        ctx.strokeStyle = `rgba(244, 67, 54, ${glowIntensity})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(track2X - 1, track2Y - 1, track2W + 2, trackH + 2, ecoBarR);
        ctx.stroke();
    }
    
    ctx.restore();
    
    // 数值
    const ecoPct = Math.round(ecoDensity * 100);
    ctx.font = '12px Arial';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.90)';
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1.5;
    ctx.strokeText(`${ecoPct}%`, barX + barW - 10, ecoRowY);
    ctx.fillText(`${ecoPct}%`, barX + barW - 10, ecoRowY);
    
    // 🛑 [保存布局信息] 保存阳光调节条的布局信息到 state，供点击处理使用
    state._sunSliderLayout = {
        trackX: track1X,
        trackW: track1W,
        trackY: track1Y,
        trackH: trackH,
        rowY: sunRowY
    };
    
    ctx.restore();
    
    // 🟢 [水质恶化停产] 如果密度 > 1.0，显示停产警告
    const den = Math.max(0, Math.min(1.2, density));
    if (den >= 1.0) {
        const warningY = actualBarY - 25;
        const warningX = barX + barW / 2;
        drawText("🚫 水质恶化 鸭子停产！", warningX, warningY, 14, '#FF5252', {
            align: 'center',
            stroke: true,
            strokeColor: 'rgba(0,0,0,0.5)',
            strokeWidth: 3
        });
    }
    
    // 🟢 [饥饿缓冲] 如果浮萍耗尽且处于缓冲期，显示倒计时警告
    if (state && state.starvationTimer !== undefined && state.starvationTimer > 0 && state.starvationTimer < 3) {
        const remainingTime = 3 - state.starvationTimer;
        const warningY = actualBarY - 45;
        const warningX = barX + barW / 2;
        drawText(`⚠️ 浮萍耗尽！${remainingTime}秒后开始扣费`, warningX, warningY, 13, '#FF6B35', {
            align: 'center',
            stroke: true,
            strokeColor: 'rgba(255,255,255,0.9)',
            strokeWidth: 2
        });
    }

    // ===== Bottom buttons (C2) =====
    const buy = bottom.buyBtn;
    const barn = bottom.barnBtn;
    const bs = state.btnScales || {};
    
    // ✅ [统一按钮样式] 买鸭子按钮：图标+文字，不显示价格（因为弹窗有多种价格），统一圆角
    const btnR = Math.floor(buy.h / 2); // 统一使用胶囊形圆角
    drawPrettyButton({
        x: buy.x, y: buy.y, w: buy.w, h: buy.h,
        text: '买鸭子',
        subText: '', // 不显示价格
        icon: IMG.icon_duck_male || IMG.icon_barn || null,
        colorType: 'buy',
        scale: bs.buy_main || 1,
        disabled: false, // 按钮本身不禁用，弹窗内再判断
        r: btnR
    });
    drawPrettyButton({
        x: barn.x, y: barn.y, w: barn.w, h: barn.h,
        text: '鸭棚',
        subText: '',
        icon: IMG.icon_barn || null,
        colorType: 'wood',
        scale: bs.barn_main || 1,
        disabled: false,
        r: btnR // 统一圆角
    });
}

function drawUI(density = 0) {
    // 🟢 新主界面 HUD：严格按原型布局绘制
    drawUI_v3(density);
    return;

    const hud = getTopHudLayout();
    const avatar = hud.avatar;
    const coin = hud.coin;
    const progress = hud.progress;
    
    // 头像
    ctx.save(); ctx.beginPath(); ctx.arc(avatar.x + avatar.size/2, avatar.y + avatar.size/2, avatar.size/2 + 2, 0, Math.PI*2); ctx.fillStyle = '#FFF'; ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.arc(avatar.x + avatar.size/2, avatar.y + avatar.size/2, avatar.size/2, 0, Math.PI*2); ctx.clip();
    let avatarDrawn = false;
    if (state.avatarUrl) { let img = getAvatarImage(state.avatarUrl); if(img && img.complete) { ctx.drawImage(img, avatar.x, avatar.y, avatar.size, avatar.size); avatarDrawn=true; } }
    if (!avatarDrawn) { if(IMG.avatar.complete) ctx.drawImage(IMG.avatar, avatar.x, avatar.y, avatar.size, avatar.size); else { ctx.fillStyle='#EEE'; ctx.fill(); } }
    ctx.restore();
    
    // 名字
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 2; ctx.shadowOffsetX = 1; ctx.shadowOffsetY = 1;
    drawText(state.playerName || "游客", hud.name.x, hud.name.y, hud.name.fontSize, '#FFF', {align:'left'});
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
    
    // 等级标签（精致版）
    drawLevelBadge(hud.level.x, hud.level.y, state.level);

    // 🟢 [资源重构] 右侧胶囊1：icon_coin + 金币
    let coinValText = `¥${Math.floor(state.money)}`;
    ctx.font = "bold " + coin.fontSize + "px Arial";
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.roundRect(coin.bgX, coin.bgY, coin.capsuleW, coin.capsuleH, 16);
    ctx.fill();
    if (IMG.icon_coin && IMG.icon_coin.complete) {
        drawSafe(IMG.icon_coin, coin.iconX, coin.iconY, coin.iconSize, coin.iconSize);
    }
    drawText(coinValText, coin.textX, coin.textY, coin.fontSize, '#FFD700', {align:'left'});
    
    // 🟢 [资源重构] 右侧胶囊2：icon_target + 目标
    const targetHud = hud.target;
    let target = (state.levelConfig && Number.isFinite(state.levelConfig.moneyTarget))
                 ? state.levelConfig.moneyTarget
                 : CONF.TARGET_MONEY;
    target = Number(target) || 0;
    let displayTarget = (target > 10000000) ? "..." : Math.floor(target);
    let targetText = `目标: ¥${displayTarget}`;
    ctx.font = "bold " + targetHud.fontSize + "px Arial";
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.roundRect(targetHud.bgX, targetHud.bgY, targetHud.capsuleW, targetHud.capsuleH, 16);
    ctx.fill();
    if (IMG.icon_target && IMG.icon_target.complete) {
        drawSafe(IMG.icon_target, targetHud.iconX, targetHud.iconY, targetHud.iconSize, targetHud.iconSize);
    }
    drawText(targetText, targetHud.textX, targetHud.textY, targetHud.fontSize, '#FFF', {align:'left'});
    
    // 🟢 [批次4-4] 副目标进度显示
    let subGoalY = targetHud.bgY + targetHud.capsuleH + 10;
    if (state.levelInfo && state.levelInfo.subGoal && state.subGoalTarget > 0) {
        // 实时更新副目标进度（对于需要实时统计的类型）
        if (state.subGoalType === 'swan' && state.level === 2) {
            // 🟢 [出战限制] 只计算在水面的天鹅
            let swanCount = state.ducks.filter(d => d.onField && d.type === 'goose').length;
            state.subGoalProgress = swanCount;
        }
        
        let subGoalText = state.levelInfo.subGoal.text;
        let progressText = `${subGoalText}: ${state.subGoalProgress}/${state.subGoalTarget}`;
        let progressRatio = state.subGoalProgress / state.subGoalTarget;
        ctx.font = "11px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = progressRatio >= 1 ? '#4CAF50' : '#FFC107';
        drawText(progressText, screenWidth/2, subGoalY, 11, progressRatio >= 1 ? '#4CAF50' : '#FFC107');
        subGoalY += 16;
    }
    
    // 🟢 [批次3-1] 状态提示角标
    let statusY = subGoalY;
    if (state.isSlidingSun) {
        ctx.font = "12px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFD700';
        drawText("☀️ 调整阳光中", screenWidth/2, statusY, 12, '#FFD700', {shadow:true});
        statusY += 18;
    }
    if (state.combo > 0) {
        ctx.font = "bold 13px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FF5722';
        drawText(`连击 x${state.combo}`, screenWidth/2, statusY, 13, '#FF5722', {stroke:true, strokeColor:'#FFF', strokeWidth:2});
        statusY += 18;
    }
    
    // 🟢 [批次16] 每日挑战显示
    if (state.gameMode === 'daily') {
        const { getDailySeed } = require('./logic.js');
        const dailySeed = getDailySeed();
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        ctx.font = "12px Arial";
        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFD700';
        ctx.fillText(`📅 今日挑战: ${dateStr} (seed: ${dailySeed})`, 10, topOffset + 20);
    }
    
    // 🟢 [资源重构] 右侧按钮：鸭棚/商店/任务/暂停/设置（使用 images/new/ 图标）
    const icons = getRightIconLayout();
    const iconSize = icons.iconSize;
    const drawRightBtn = (rect, img, active) => {
        ctx.save();
        // 背景框始终绘制（即使图标未加载）
        ctx.fillStyle = active ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.20)';
        ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // 绘制图标（如果已加载）
        if (img && img.complete) {
            drawSafe(img, rect.x, rect.y, rect.w, rect.h);
        } else {
            // 图标未加载时显示占位符
            ctx.fillStyle = '#FFF';
            ctx.font = '20px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', rect.x + rect.w / 2, rect.y + rect.h / 2);
        }
        ctx.restore();
    };
    drawRightBtn(icons.barn, IMG.icon_barn || null, !!state.showBarn);
    drawRightBtn(icons.shop, IMG.icon_shop || null, state.scene === 'shop');
    drawRightBtn(icons.task, IMG.icon_quest || null, !!state.showQuests);
    drawRightBtn(icons.pause, IMG.icon_pause || null, state.scene === 'paused');
    drawRightBtn(icons.settings, IMG.icon_settings || null, false);
    
    // 🟢 [批次3-2] Level4 夜晚视野受限提示
    if (state.level === 4 && state.isNight && !state.hasFirefly) {
        ctx.font = "12px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = '#9C27B0';
        drawText("🌑 视野受限：用萤火虫/看广告跳过", screenWidth/2, statusY, 12, '#9C27B0', {shadow:true, stroke:true});
    }
    
    // 🟢 [批次19] 事件系统提示
    if (state.event && state.event.active && state.event.type) {
        const eventNames = {
            'trashStorm': { text: '🗑️ 垃圾风暴', color: '#9E9E9E' },
            'coldSnap': { text: '❄️ 寒流来袭', color: '#2196F3' },
            'marketBoom': { text: '📈 市场繁荣', color: '#4CAF50' },
            'inspection': { text: '🔍 生态检查', color: '#FF9800' }
        };
        const eventInfo = eventNames[state.event.type] || { text: '⚠️ 事件', color: '#FF5722' };
        const remainingTime = Math.ceil(state.event.timer / 60); // 转换为秒
        
        ctx.font = "bold 13px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = eventInfo.color;
        const eventY = statusY;
        // 🟢 [主页布局v2] 事件图标（可用则替换emoji）
        if (IMG.ui_icon_event && IMG.ui_icon_event.complete) {
            drawSafe(IMG.ui_icon_event, screenWidth/2 - 80, eventY - 12, 22, 22);
        }
        drawText(`${eventInfo.text} (${remainingTime}s)`, screenWidth/2, eventY, 13, eventInfo.color, {
            shadow: true,
            stroke: true,
            strokeColor: '#FFF',
            strokeWidth: 2
        });
        statusY += 20;
    }
    
    // 🟢 [批次12] 气候状态提示（寒冷/夜晚）
    if (state.levelClimate) {
        let climateY = statusY;
        if (state.levelClimate.cold) {
            ctx.font = "12px Arial";
            ctx.textAlign = 'left';
            ctx.fillStyle = '#64B5F6';
            drawText("❄️ 寒冷", 20, climateY, 12, '#64B5F6', {shadow:true});
            climateY += 18;
        }
        if (state.isNight) {
            ctx.font = "12px Arial";
            ctx.textAlign = 'left';
            ctx.fillStyle = '#9C27B0';
            drawText("🌙 夜晚", 20, climateY, 12, '#9C27B0', {shadow:true});
            // 显示下一次切换倒计时
            if (state.levelClimate.nightCycle) {
                let cycleDuration = state.nightCycleDuration || 3600;
                let nightDuration = Math.floor(cycleDuration * (state.levelClimate.nightRatio || 0.35));
                let dayDuration = cycleDuration - nightDuration;
                let currentPhaseDuration = state.isNight ? nightDuration : dayDuration;
                let remainingFrames = currentPhaseDuration - state.nightCycleTimer;
                let remainingSeconds = Math.ceil(remainingFrames / 60);
                ctx.font = "10px Arial";
                ctx.fillStyle = '#9C27B0';
                drawText(`切换: ${remainingSeconds}s`, 20, climateY + 15, 10, '#9C27B0', {shadow:true});
            }
        }
    }
    
    // 🟢 [批次13] 同类型堆叠惩罚提示
    if (state.levelSameTypePenalty > 0) {
        let typeCounts = {};
        state.ducks.forEach(d => {
            if (d && d.onField && d.duckType) {
                typeCounts[d.duckType] = (typeCounts[d.duckType] || 0) + 1;
            }
        });
        let penalizedTypes = [];
        Object.keys(typeCounts).forEach(type => {
            if (typeCounts[type] > 5) {
                let penalty = state.levelSameTypePenalty * 0.08 * (typeCounts[type] - 5);
                let penaltyPercent = Math.round((1.0 - Math.max(0.6, 1.0 - penalty)) * 100);
                penalizedTypes.push({ type, count: typeCounts[type], penalty: penaltyPercent });
            }
        });
        if (penalizedTypes.length > 0) {
            ctx.font = "11px Arial";
            ctx.textAlign = 'right';
            ctx.fillStyle = '#FF9800';
            let penaltyText = penalizedTypes.map(p => `${p.type}×${p.count}: -${p.penalty}%`).join(' ');
            drawText(`同类过多：${penaltyText}`, screenWidth - 20, topOffset + 100, 11, '#FF9800', {shadow:true});
        }
    }

    // 紧急救援 UI
    if (state.emergencyTimer > 0) {
        let seconds = Math.ceil(state.emergencyTimer / 60);
        const emergency = hud.emergency;
        ctx.fillStyle = 'rgba(255, 0, 0, 0.7)';
        ctx.beginPath(); ctx.roundRect(emergency.x, emergency.y, emergency.w, emergency.h, 15); ctx.fill();
        drawText(`🚑 紧急续命 ${seconds}s`, screenWidth/2, emergency.y + emergency.h/2, 16, '#FFF', {stroke:true});
    }

    // 广告按钮：跳过黑夜
    if (state.level === 4 && state.isNight) {
        const nightSkip = getRightIconLayout().nightSkip;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath(); ctx.roundRect(nightSkip.x, nightSkip.y, nightSkip.w, nightSkip.h, 20); ctx.fill();
        ctx.strokeStyle = '#FFD700'; ctx.lineWidth = 2; ctx.stroke();
        drawText("🌙 跳过黑夜 (AD)", nightSkip.x + nightSkip.w/2, nightSkip.y + nightSkip.h/2, 14, '#FFD700');
    }
    // 🟢 [主页布局v2] 右侧按钮已在上方统一绘制（不再绘制旧的仓库/背包/档案竖排区）

    // 底部控制
    const bottom = getBottomControlsLayout();
    const sun = bottom.sun;
    
    drawSafe(IMG.btn_sun, sun.trackX, sun.trackY, sun.trackW, sun.trackH);
    let sunX = sun.trackX + 15 + (sun.trackW - 30) * (state.sunlight / 100);
    drawSafe(IMG.icon_sun, sunX - sun.sunIconOffset, sun.trackY - 5, sun.sunIconSize, sun.sunIconSize); 
    
    // 🟢 [资源重构] 密度条（使用新布局和图标）
    // 优先使用新布局 density，如果不存在则使用旧布局 density_old
    const densityBar = bottom.density ? bottom.density : bottom.density_old;
    // 密度条左侧用 icon_density
    if (IMG.icon_density && IMG.icon_density.complete) {
        drawSafe(IMG.icon_density, densityBar.x, densityBar.y + (densityBar.h - 24) / 2, 24, 24);
    }
    // 密度条背景
    const densityBarX = densityBar.x + (IMG.icon_density && IMG.icon_density.complete ? 30 : 0);
    const densityBarW = densityBar.w - (IMG.icon_density && IMG.icon_density.complete ? 30 : 0);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.roundRect(densityBarX, densityBar.y, densityBarW, densityBar.h, 4);
    ctx.fill();
    
    let denW = Math.min(1, density) * densityBarW;
    let denColor = density > 0.8 ? '#F44336' : (density > 0.5 ? '#FFC107' : '#4CAF50');
    ctx.fillStyle = denColor;
    ctx.beginPath();
    ctx.roundRect(densityBarX, densityBar.y, denW, densityBar.h, 4);
    ctx.fill();
    
    // 🟢 [资源重构] 水质污染临界时显示 icon_overflow / icon_warning
    let densityPercent = Math.round(density * 100);
    if (density > 1.0) {
        // 超过100%时，显示红色警告图标
        if (IMG.icon_overflow && IMG.icon_overflow.complete) {
            drawSafe(IMG.icon_overflow, densityBarX + densityBarW + 10, densityBar.y + (densityBar.h - 24) / 2, 24, 24);
        }
        let overflowText = `${densityPercent}%`;
        drawText(overflowText, densityBarX + densityBarW / 2, densityBar.y + densityBar.h / 2, 14, '#F44336', {stroke:true, strokeColor:'#000', strokeWidth:2});
    } else if (density > 0.9) {
        if (IMG.icon_warning && IMG.icon_warning.complete) {
            drawSafe(IMG.icon_warning, densityBarX + densityBarW + 10, densityBar.y + (densityBar.h - 24) / 2, 24, 24);
        }
        drawText(`${densityPercent}%`, densityBarX + densityBarW / 2, densityBar.y + densityBar.h / 2, 12, '#FFC107', {stroke:true});
    } else if (density > 0.7) {
        drawText(`${densityPercent}%`, densityBarX + densityBarW / 2, densityBar.y + densityBar.h / 2, 12, '#FFF');
    }
    
    // 🟢 [批次4-1] 预计水质污染时间
    let overflowTimeText = '';
    if (state.densityHistory && state.densityHistory.length >= 2) {
        let recent = state.densityHistory.slice(-10); // 最近10个记录点
        if (recent.length >= 2) {
            let first = recent[0];
            let last = recent[recent.length - 1];
            let framesDiff = last.frameCount - first.frameCount;
            let densityDiff = last.density - first.density;
            if (framesDiff > 0 && densityDiff > 0) {
                let growthRate = densityDiff / framesDiff; // 每帧增长
                if (growthRate > 0) {
                    let remainingTo100 = 1.0 - density;
                    let framesToOverflow = remainingTo100 / growthRate;
                    let secondsToOverflow = Math.ceil(framesToOverflow / 60);
                    if (secondsToOverflow > 0 && secondsToOverflow < 3600) {
                        overflowTimeText = `预计${secondsToOverflow}秒后水质污染`;
                    }
                }
            }
        }
    }
    if (!overflowTimeText && density > 0.7) {
        overflowTimeText = '计算中...';
    }
    if (overflowTimeText) {
        ctx.font = "11px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = density > 0.9 ? '#F44336' : '#FFC107';
        drawText(overflowTimeText, densityBarX + densityBarW / 2, densityBar.y + densityBar.h + 12, 11, density > 0.9 ? '#F44336' : '#FFC107');
    }
    
    // 🟢 [资源重构] 底部环境胶囊（绘制环境图标组合）
    if (bottom.envCapsule) {
        const env = state.env || {};
        const capsule = bottom.envCapsule;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.roundRect(capsule.x, capsule.y, capsule.w, capsule.h, 8);
        ctx.fill();
        
        let iconX = capsule.x + 10;
        let iconY = capsule.y + (capsule.h - 24) / 2;
        const iconSize = 24;
        const iconGap = 8;
        
        // day/night
        if (env.timeOfDay === 'night' && IMG.icon_night && IMG.icon_night.complete) {
            drawSafe(IMG.icon_night, iconX, iconY, iconSize, iconSize);
            iconX += iconSize + iconGap;
        } else if (env.timeOfDay === 'day' && IMG.icon_day && IMG.icon_day.complete) {
            drawSafe(IMG.icon_day, iconX, iconY, iconSize, iconSize);
            iconX += iconSize + iconGap;
        }
        
        // weather
        if (env.weather === 'cold' && IMG.icon_cold && IMG.icon_cold.complete) {
            drawSafe(IMG.icon_cold, iconX, iconY, iconSize, iconSize);
            iconX += iconSize + iconGap;
        } else if (env.weather === 'heat' && IMG.icon_heat && IMG.icon_heat.complete) {
            drawSafe(IMG.icon_heat, iconX, iconY, iconSize, iconSize);
            iconX += iconSize + iconGap;
        } else if (env.weather === 'fog' && IMG.icon_fog && IMG.icon_fog.complete) {
            drawSafe(IMG.icon_fog, iconX, iconY, iconSize, iconSize);
            iconX += iconSize + iconGap;
        }
        
        // water
        if (env.water === 'polluted' && IMG.icon_polluted && IMG.icon_polluted.complete) {
            drawSafe(IMG.icon_polluted, iconX, iconY, iconSize, iconSize);
        }
    }
    
    // 底部按钮 - 全新绘制
    const buyDuck = bottom.buyDuck;
    const shop = bottom.shop;
    let cost = (state.level === 5) ? 10.00 : 5.00;
    let duckBtnText = "买鸭子";
    let canBuy = state.money >= cost;
    
    // 买鸭子按钮（更圆润）
    drawPrettyButton({
        x: buyDuck.x, y: buyDuck.y, w: buyDuck.w, h: buyDuck.h,
        text: duckBtnText,
        subText: `¥${cost.toFixed(0)}`,
        icon: IMG.icon_duck_male,
        colorType: 'green',
        scale: state.btnScales.buy_duck || 1,
        disabled: !canBuy,
        r: buyDuck.h / 2  // 胶囊形圆角
    });
    
    // 百货店按钮（更圆润）
    drawPrettyButton({
        x: shop.x, y: shop.y, w: shop.w, h: shop.h,
        text: "百货店",
        subText: "道具/升级",
        icon: IMG.icon_home,
        colorType: 'blue',
        scale: state.btnScales.buy_more || 1,
        disabled: false,
        r: shop.h / 2  // 胶囊形圆角
    });
    
    // 🐟 Level 6: 钓鱼装备栏（在生态进度条上方）
    if (state.level === 6 && state.fishing) {
        let hasFishingRod = state.fishing.rodDurability > 0;
        let isFishing = state.fishing.isActive;
        
        // 装备栏位置：生态进度条上方
        const fishing = bottom.fishing;
        
        if (hasFishingRod || isFishing) {
            // 有钓竿：显示装备状态
            ctx.fillStyle = isFishing ? 'rgba(76, 175, 80, 0.9)' : 'rgba(0,0,0,0.6)';
            ctx.beginPath();
            ctx.roundRect(fishing.equipX, fishing.equipY, fishing.equipW, fishing.equipH, 8);
            ctx.fill();
            
            ctx.font = "12px Arial";
            ctx.textAlign = 'center';
            ctx.fillStyle = '#FFF';
            ctx.fillText(isFishing ? "收竿" : `🎣 ${state.fishing.rodDurability}次`, fishing.equipX + fishing.equipW/2, fishing.equipY + 14);
            
            if (!isFishing) {
                ctx.font = "10px Arial";
                ctx.fillStyle = '#8BC34A';
                ctx.fillText("点击钓鱼", fishing.equipX + fishing.equipW/2, fishing.equipY + 28);
            } else {
                ctx.font = "10px Arial";
                ctx.fillStyle = '#FFEB3B';
                ctx.fillText("点击取消", fishing.equipX + fishing.equipW/2, fishing.equipY + 28);
            }
        } else {
            // 无钓竿：灰色提示
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.beginPath();
            ctx.roundRect(fishing.equipX, fishing.equipY, fishing.equipW, fishing.equipH, 8);
            ctx.fill();
            
            ctx.font = "11px Arial";
            ctx.textAlign = 'center';
            ctx.fillStyle = '#9E9E9E';
            ctx.fillText("🎣 无竿", fishing.equipX + fishing.equipW/2, fishing.equipY + 22);
        }
    }
}

function drawStart() { 
    try {
        const start = getStartLayout();
        drawSafe(IMG.logo_duck, start.logo.x, start.logo.y, start.logo.w, start.logo.h); 
        drawSafe(IMG.panel_lobby, start.panel.x, start.panel.y, start.panel.w, start.panel.h); 
        ctx.save(); ctx.beginPath(); ctx.arc(screenWidth/2, start.avatar.y + start.avatar.size/2, start.avatar.size/2, 0, Math.PI*2); ctx.clip(); 
        let avatarDrawn = false;
        try { let img = getAvatarImage(state.avatarUrl); if (img && img.complete) { ctx.drawImage(img, start.avatar.x, start.avatar.y, start.avatar.size, start.avatar.size); avatarDrawn = true; } } catch(e){}
        if (!avatarDrawn) { if(IMG.avatar.complete) ctx.drawImage(IMG.avatar, start.avatar.x, start.avatar.y, start.avatar.size, start.avatar.size); else { ctx.fillStyle='#EEE'; ctx.fill(); } }
        ctx.restore(); 
        drawText(state.playerName, screenWidth/2, start.avatar.y + start.avatar.size + 25, 18, '#5D4037', {shadow:true}); 
        let scale = 1 + Math.sin(state.frameCount * 0.05) * 0.02; let dw = start.startButton.w * scale, dh = start.startButton.h * scale; let dx = start.startButton.x + (start.startButton.w - dw)/2, dy = start.startButton.y + (start.startButton.h - dh)/2;
        drawCapsuleButton(dx, dy, dw, dh, "开始游戏", "green");
        
        // 🟢 [批次15] 模式选择按钮
        const modeButtons = start.modeButtons;
        const currentMode = state.gameMode || 'campaign';
        drawCapsuleButton(modeButtons.campaign.x, modeButtons.campaign.y, modeButtons.campaign.w, modeButtons.campaign.h, 
                         currentMode === 'campaign' ? "✓ 闯关模式" : "闯关模式", 
                         currentMode === 'campaign' ? 'green' : 'blue');
        drawCapsuleButton(modeButtons.endless.x, modeButtons.endless.y, modeButtons.endless.w, modeButtons.endless.h, 
                         currentMode === 'endless' ? "✓ 无尽模式" : "无尽模式", 
                         currentMode === 'endless' ? 'green' : 'blue');
        drawCapsuleButton(modeButtons.daily.x, modeButtons.daily.y, modeButtons.daily.w, modeButtons.daily.h, 
                         currentMode === 'daily' ? "✓ 每日挑战" : "每日挑战", 
                         currentMode === 'daily' ? 'green' : 'blue');
        
        drawSafe(IMG.icon_rank, start.icons.rank.x, start.icons.rank.y, start.icons.rank.w, start.icons.rank.h);
        drawSafe(IMG.icon_game_club, start.icons.gameClub.x, start.icons.gameClub.y, start.icons.gameClub.w, start.icons.gameClub.h);
        drawSafe(IMG.icon_guide, start.icons.guide.x, start.icons.guide.y, start.icons.guide.w, start.icons.guide.h);
        drawSafe(IMG.icon_mail, start.icons.mail.x, start.icons.mail.y, start.icons.mail.w, start.icons.mail.h);
        if (state.showRank) drawRankPopup(); 
        if (state.showGuide) drawGuidePopup(); 
    } catch(e) { console.error("DrawStart Error:", e); }
}

function drawShop() {
  const shop = getShopLayout();
  const popup = shop.popup;
  drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "📦 采购中心");
  drawText(`当前资金: ¥${state.money.toFixed(2)}`, screenWidth/2, popup.py + 85, 16, '#8D6E63', {shadow:true});
  const PAGE_SIZE = shop.PAGE_SIZE; let totalPages = Math.ceil(CONF.SHOP_ITEMS.length / PAGE_SIZE); let startIdx = state.shopPage * PAGE_SIZE; let currentItems = CONF.SHOP_ITEMS.slice(startIdx, startIdx + PAGE_SIZE);
  let startY = shop.startY; let itemW = shop.itemW; let itemH = shop.itemH;
  currentItems.forEach((item, i) => {
      let row = Math.floor(i / 2); let col = i % 2; let ix = popup.px + 20 + col * (itemW + 20); let iy = startY + row * (itemH + 20);
      let realIndex = startIdx + i; let isUnlock = state.level >= item.level; let isSelected = state.selectedShopItem === realIndex;
      ctx.fillStyle = isSelected ? '#FFECB3' : '#FFF3E0'; ctx.strokeStyle = isSelected ? '#FF9800' : '#E0E0E0'; ctx.lineWidth = isSelected ? 4 : 2; ctx.beginPath(); ctx.roundRect(ix, iy, itemW, itemH, 15); ctx.fill(); ctx.stroke();
      // 处理不同类型的图标
      let iconDrawn = false;
      if (item.icon) {
          if (typeof item.icon === 'string') {
              // emoji或IMG引用
              if (IMG[item.icon] && IMG[item.icon].complete) {
                  drawSafe(IMG[item.icon], ix + itemW/2 - 25, iy + 15, 50, 50);
                  iconDrawn = true;
              } else {
                  // 作为emoji显示
                  ctx.font = "36px Arial"; ctx.textAlign = 'center';
                  ctx.fillText(item.icon, ix + itemW/2, iy + 50);
                  iconDrawn = true;
              }
          } else if (item.icon.complete) {
              drawSafe(item.icon, ix + itemW/2 - 25, iy + 15, 50, 50);
              iconDrawn = true;
          }
      }
      // 根据item.id匹配默认图标
      if (!iconDrawn) {
          let defaultIcons = { 'firefly': IMG.icon_firefly, 'potion': IMG.potion, 'goose': IMG.icon_goose, 'dog': IMG.dog_sit, 'seed': IMG.icon_seed, 'barrier': IMG.icon_net, 'new_net': IMG.icon_net_hand, 'nuke': IMG.nuke };
          let defIcon = defaultIcons[item.id];
          if (defIcon && defIcon.complete) { drawSafe(defIcon, ix + itemW/2 - 25, iy + 15, 50, 50); }
          else { ctx.fillStyle = '#DDD'; ctx.beginPath(); ctx.arc(ix + itemW/2, iy + 40, 20, 0, 6.28); ctx.fill(); }
      }
      drawText(item.name, ix + itemW/2, iy + 85, 14, '#5D4037');
      // 🟢 显示解锁等级和价格（即使已解锁也显示等级）
      const unlockLevel = item.level || 1;
      if (isUnlock) { 
          drawText(`Lv.${unlockLevel}解锁  ¥${item.price.toFixed(2)}`, ix + itemW/2, iy + 110, 13, '#4CAF50', {stroke:true, strokeWidth:2, strokeColor:'#FFF'}); 
      } else { 
          drawText(`Lv.${unlockLevel}解锁`, ix + itemW/2, iy + 110, 12, '#9E9E9E'); 
      }
  });
  if (totalPages > 1) {
      if (state.shopPage > 0 && IMG.btn_arrow_left.complete) drawSafe(IMG.btn_arrow_left, shop.leftArrow.x, shop.leftArrow.y, shop.arrowSize, shop.arrowSize);
      if (state.shopPage < totalPages - 1 && IMG.btn_arrow_right.complete) drawSafe(IMG.btn_arrow_right, shop.rightArrow.x, shop.rightArrow.y, shop.arrowSize, shop.arrowSize);
      for(let p=0; p<totalPages; p++) { ctx.fillStyle = (p === state.shopPage) ? '#FF9800' : '#DDD'; ctx.beginPath(); ctx.arc(screenWidth/2 - (totalPages-1)*10 + p*20, popup.py + popup.h - 90, 5, 0, 6.28); ctx.fill(); }
  }
  let btnY = popup.py + popup.h - 70;
  if (state.selectedShopItem !== null) {
      let item = CONF.SHOP_ITEMS[state.selectedShopItem]; ctx.fillStyle = '#795548'; ctx.font="12px Arial"; ctx.textAlign='center';
      let descLines = item.desc.split('\n'); descLines.forEach((l, k) => ctx.fillText(l, screenWidth/2, btnY - 35 - (descLines.length - 1 - k)*16));
      let isUnlock = state.level >= item.level;
      let canBuy = isUnlock && state.money >= item.price;
      const buyBtn = shop.buyButton;
      drawPrettyButton({
          x: buyBtn.x, y: buyBtn.y, w: buyBtn.w, h: buyBtn.h,
          text: canBuy ? "购买" : (isUnlock ? "资金不足" : "未解锁"),
          colorType: canBuy ? 'green' : 'gray',
          disabled: !canBuy,
          r: 21
      });
  } else { ctx.fillStyle = '#9E9E9E'; ctx.font="14px Arial"; ctx.textAlign='center'; ctx.fillText("请选择一个商品", screenWidth/2, btnY + 20); }
}

function drawBagPopup() {
    const popup = getPopupLayout('bag');
    const grid = getBagGridLayout();
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "🎒 工具背包");
    
    let inv = state.inventory || {}; 
    let netCount = (state.hasNet ? 1 : 0) + (inv.net > 1 ? inv.net - 1 : 0);
    
    let allItems = [ 
        { id: 'net', icon: IMG.icon_net_hand, name: "网兜", count: netCount, price: CONF.RECYCLE_NET, desc: "用于手动收割" }, 
        { id: 'seed', icon: IMG.item_seed, name: "种子", count: inv.seed, price: 1, type: 'consume', desc: "补充30个浮萍" },
        { id: 'firefly', icon: IMG.icon_firefly, name: "萤火虫", count: inv.firefly, price: CONF.FIREFLY_COST * CONF.RECYCLE_ITEM_RATIO, type: 'consume', desc: "夜间照明防暴走" }, 
        { id: 'potion', icon: IMG.item_potion, name: "生长剂", count: inv.potion, price: 10 * CONF.RECYCLE_ITEM_RATIO, type: 'consume', desc: "全屏浮萍催熟" }, 
        { id: 'nuke', icon: IMG.nuke, name: "除草剂", count: inv.nuke, price: 100 * CONF.RECYCLE_ITEM_RATIO, type: 'consume', desc: "恢复到50浮萍\n清理所有毒物" },
        { id: 'fodder_sos', icon: IMG.item_fodder_sos, name: "救急饲料", count: inv.fodder_sos, price: 0, type: 'passive', desc: "濒危时自动生效" } 
    ];

    let visibleItems = allItems.filter(i => i.count > 0);

    const cols = 3; 
    const rows = 3;
    const pageSize = cols * rows;
    const totalPages = Math.ceil(visibleItems.length / pageSize);
    if (state.bagPage >= totalPages && totalPages > 0) state.bagPage = totalPages - 1;
    
    let startIdx = state.bagPage * pageSize;
    let pageItems = visibleItems.slice(startIdx, startIdx + pageSize);

    const startX = grid.startX; const startY = grid.startY;
    const slotSize = grid.slotSize; const gap = grid.gap;

    pageItems.forEach((it, i) => {
        let row = Math.floor(i / cols); let col = i % cols;
        let slotX = startX + col * (slotSize + gap);
        let slotY = startY + row * (slotSize + gap);

        let isSelected = (state.selectedBagId === it.id);
        ctx.fillStyle = isSelected ? '#FFF8E1' : '#F5F5F5';
        ctx.strokeStyle = isSelected ? '#FF9800' : '#E0E0E0';
        ctx.lineWidth = isSelected ? 3 : 1;
        
        ctx.beginPath(); ctx.roundRect(slotX, slotY, slotSize, slotSize, 10); ctx.fill(); ctx.stroke();

        if (it.icon && it.icon.complete) {
            drawSafe(it.icon, slotX + 10, slotY + 10, slotSize - 20, slotSize - 20);
        }

        let badgeR = 10;
        let badgeX = slotX + slotSize - badgeR - 2;
        let badgeY = slotY + badgeR + 2;
        ctx.fillStyle = '#F44336';
        ctx.beginPath(); ctx.arc(badgeX, badgeY, badgeR, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#FFF'; ctx.font = "bold 12px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(it.count, badgeX, badgeY + 1);
    });

    if (totalPages > 1) {
        if (state.bagPage > 0 && IMG.btn_arrow_left.complete) drawSafe(IMG.btn_arrow_left, grid.leftArrow.x, grid.leftArrow.y, grid.arrowSize, grid.arrowSize);
        if (state.bagPage < totalPages - 1 && IMG.btn_arrow_right.complete) drawSafe(IMG.btn_arrow_right, grid.rightArrow.x, grid.rightArrow.y, grid.arrowSize, grid.arrowSize);
        
        for(let p=0; p<totalPages; p++) { 
            ctx.fillStyle = (p === state.bagPage) ? '#FF9800' : '#DDD'; 
            ctx.beginPath(); ctx.arc(popup.px + popup.w/2 - (totalPages-1)*10 + p*20, grid.pageY + 20, 4, 0, 6.28); ctx.fill(); 
        }
    }

    let selectedItem = visibleItems.find(it => it.id === state.selectedBagId);
    let bottomY = grid.bottomY; 
    
    if (selectedItem) {
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = '#333'; ctx.font = "bold 16px Arial";
        ctx.fillText(selectedItem.name, popup.px + 25, bottomY);
        
        ctx.fillStyle = '#666'; ctx.font = "12px Arial";
        ctx.fillText(selectedItem.desc, popup.px + 25, bottomY + 25);

        let btnH = grid.useButton.h; let btnW = grid.useButton.w;
        let btnY = bottomY + 10;
        let rightX = popup.px + popup.w - 20;

        if (selectedItem.type === 'consume' && selectedItem.count > 0) {
            drawPrettyButton({ x: rightX - btnW, y: btnY, w: btnW, h: btnH, text: "使用", colorType: "green", r: 18 });
            rightX -= (btnW + 10);
        }

        if (selectedItem.price > 0 && selectedItem.count > 0) {
            let sellText = `卖 ¥${selectedItem.price}`;
            drawPrettyButton({ x: rightX - btnW, y: btnY, w: btnW, h: btnH, text: sellText, colorType: "orange", r: 18 });
        }
    } else {
        ctx.fillStyle = '#999'; ctx.font = "14px Arial"; ctx.textAlign = 'center';
        ctx.fillText(visibleItems.length > 0 ? "点击物品查看详情" : "背包空空如也", popup.px + popup.w/2, bottomY + 25);
    }
}

// 🟢 [批次D] 补给系统（商店/背包/装备）统一面板
function drawSupplyPanel() {
    const popup = getPopupLayout('shop'); // 复用商店尺寸（先最小可用）
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "📦 补给");

    // Tabs
    const tabY = popup.py + 58;
    const tabH = 36;
    const tabW = (popup.w - 60) / 3;
    const tabX0 = popup.px + 20;
    const tabs = [
        { id: 'shop', title: '商店', x: tabX0 },
        { id: 'bag', title: '背包', x: tabX0 + tabW + 10 },
        { id: 'gear', title: '装备', x: tabX0 + (tabW + 10) * 2 }
    ];
    tabs.forEach(t => {
        const active = (state.supplyTab || 'shop') === t.id;
        drawPrettyButton({
            x: t.x, y: tabY, w: tabW, h: tabH,
            text: t.title,
            colorType: active ? 'green' : 'gray',
            r: 18,
            scale: (state.btnScales && state.btnScales[`tab_${t.id}`]) || 1
        });
    });

    const contentY = tabY + tabH + 16;
    const listX = popup.px + 20;
    const listW = popup.w - 40;
    const rowH = 56;

    const tab = state.supplyTab || 'shop';
    if (tab === 'shop') {
        // 商店：可购买 items（按关卡解锁）
        const items = (CONF.SHOP_ITEMS || []).filter(it => it && (!it.level || (state.levelIndex + 1) >= it.level));
        let y = contentY;
        items.slice(0, 8).forEach(it => {
            // row bg
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            ctx.beginPath();
            ctx.roundRect(listX, y, listW, rowH, 14);
            ctx.fill();
            // icon
            if (it.icon && it.icon.complete) drawSafe(it.icon, listX + 10, y + 10, 36, 36);
            // name/type
            const typeTag = it.type === 'durable' ? '耐久' : (it.type === 'permanent' ? '永久' : '消耗');
            drawText(`${it.name}  · ${typeTag}`, listX + 56, y + 22, 16, '#FFF', { align: 'left', stroke: true, strokeColor: 'rgba(0,0,0,0.25)', strokeWidth: 2 });
            // 🟢 显示解锁等级和价格
            const unlockLevel = it.level || 1;
            const isUnlocked = (state.levelIndex + 1) >= unlockLevel;
            drawText(`Lv.${unlockLevel}解锁  ¥${Number(it.price || 0).toFixed(0)}`, listX + 56, y + 44, 13, isUnlocked ? 'rgba(255,255,255,0.78)' : 'rgba(255,255,255,0.50)', { align: 'left' });
            // buy btn
            const btn = { x: listX + listW - 92, y: y + 10, w: 82, h: 36 };
            drawPrettyButton({ x: btn.x, y: btn.y, w: btn.w, h: btn.h, text: '购买', colorType: 'blue', r: 18 });
            // store rects for input (lightweight)
            it._buyRect = btn;
            ctx.restore();
            y += rowH + 10;
        });
        // stash to state for input handler to reuse without recompute
        state._supplyShopVisible = items.slice(0, 8);
    } else if (tab === 'bag') {
        // 背包：仅展示 consumable
        const inv = state.inventory || {};
        const items = (CONF.SHOP_ITEMS || []).filter(it => it && it.type === 'consumable' && (inv[it.id] || 0) > 0);
        let y = contentY;
        items.forEach(it => {
            const qty = inv[it.id] || 0;
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            ctx.beginPath();
            ctx.roundRect(listX, y, listW, rowH, 14);
            ctx.fill();
            if (it.icon && it.icon.complete) drawSafe(it.icon, listX + 10, y + 10, 36, 36);
            drawText(`${it.name} ×${qty}`, listX + 56, y + 32, 16, '#FFF', { align: 'left', stroke: true, strokeColor: 'rgba(0,0,0,0.25)', strokeWidth: 2 });
            const btn = { x: listX + listW - 92, y: y + 10, w: 82, h: 36 };
            drawPrettyButton({ x: btn.x, y: btn.y, w: btn.w, h: btn.h, text: '使用', colorType: 'green', r: 18 });
            it._useRect = btn;
            ctx.restore();
            y += rowH + 10;
        });
        state._supplyBagVisible = items;
    } else {
        // gear：durable + permanent
        const eq = state.equipment || {};
        const perm = state.permanent || {};
        const all = (CONF.SHOP_ITEMS || []);
        const durables = all.filter(it => it && it.type === 'durable' && eq[it.id]);
        const permanents = all.filter(it => it && it.type === 'permanent' && perm[it.id]);
        let y = contentY;

        const drawGearRow = (it, mode) => {
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            ctx.beginPath();
            ctx.roundRect(listX, y, listW, rowH, 14);
            ctx.fill();
            if (it.icon && it.icon.complete) drawSafe(it.icon, listX + 10, y + 10, 36, 36);
            drawText(it.name, listX + 56, y + 22, 16, '#FFF', { align: 'left', stroke: true, strokeColor: 'rgba(0,0,0,0.25)', strokeWidth: 2 });
            if (mode === 'durable') {
                const e = eq[it.id];
                const d = e?.durability ?? 0;
                const dm = e?.durabilityMax ?? 1;
                // durability bar
                const bx = listX + 56;
                const by = y + 38;
                const bw = listW - 56 - 110;
                ctx.fillStyle = 'rgba(255,255,255,0.16)';
                ctx.beginPath(); ctx.roundRect(bx, by, bw, 8, 4); ctx.fill();
                ctx.fillStyle = 'rgba(76,175,80,0.70)';
                ctx.beginPath(); ctx.roundRect(bx, by, Math.max(4, bw * (d / dm)), 8, 4); ctx.fill();
                // equip button
                const btn = { x: listX + listW - 92, y: y + 10, w: 82, h: 36 };
                drawPrettyButton({ x: btn.x, y: btn.y, w: btn.w, h: btn.h, text: e?.equipped ? '卸下' : '装备', colorType: e?.equipped ? 'gray' : 'blue', r: 18 });
                it._equipRect = btn;
            } else {
                // permanent
                drawText("已激活", listX + listW - 24, y + 34, 14, 'rgba(255,255,255,0.80)', { align: 'right', stroke: true, strokeColor: 'rgba(0,0,0,0.25)', strokeWidth: 2 });
            }
            ctx.restore();
            y += rowH + 10;
        };

        durables.forEach(it => drawGearRow(it, 'durable'));
        permanents.forEach(it => drawGearRow(it, 'permanent'));

        state._supplyGearVisible = { durables, permanents };
    }
}

function drawTutorial() { 
    let step = state.tutorialStep; let hx=0, hy=0, hw=0, hh=0; let tip = "", subTip = ""; 
    if (step === 1) { tip = "欢迎来到鸭鸭池塘！"; subTip = "点击屏幕任意位置继续"; } 
    else if (step === 2) { hx = 20; hy = topOffset; hw = 220; hh = 100; tip = "这里是你的资产"; subTip = "钱不够或浮萍太满都会导致破产！"; } 
    else if (step === 3) { hw = 300; hh = 60; hx = (screenWidth-hw)/2; hy = screenHeight - 140; tip = "滑动调节阳光"; subTip = "阳光越强，浮萍长得越快"; } 
    else if (step === 4) { hw = screenWidth; hh = 100; hx = 0; hy = screenHeight - 100; tip = "购买鸭子或道具"; subTip = "鸭子吃浮萍产蛋，浮萍可卖钱"; } 
    else if (step === 5) { tip = "试着滑动屏幕！"; subTip = "像切水果一样收割浮萍赚钱"; } 
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, screenWidth, screenHeight); if (hw > 0) { ctx.rect(hx + hw, hy, -hw, hh); } ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fill('evenodd'); ctx.restore(); 
    ctx.textAlign = 'center'; ctx.fillStyle = '#FFF'; 
    let textY = (hy > screenHeight/2) ? hy - 80 : hy + hh + 60; if (step === 1) textY = screenHeight/2; 
    drawText(tip, screenWidth/2, textY, 26, '#FFD700', {stroke:true, strokeWidth:3}); drawText(subTip, screenWidth/2, textY + 40, 18, '#FFF'); if (step === 5) drawText("👆", screenWidth/2, screenHeight/2, 60, '#FFF'); ctx.font = "14px Arial"; ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.fillText("点击任意处继续", screenWidth/2, screenHeight - 30); 
}

function drawTrail() { 
    if(state.trail.length<2 || (!state.hasNet && !state.inventory.net)) return; 
    ctx.beginPath(); ctx.strokeStyle='rgba(255,255,255,0.8)'; ctx.lineWidth=5; ctx.moveTo(state.trail[0].x, state.trail[0].y); for(let i=1;i<state.trail.length;i++) ctx.lineTo(state.trail[i].x, state.trail[i].y); ctx.stroke(); let l = state.trail[state.trail.length-1]; drawSafe(IMG.sickle, l.x-20, l.y-20, 40, 40); 
}

function drawNotifications() { 
    // 🟢 [任务⑬] 使用toast动画系统
    const { getToastTransform, isToastAlive } = require('./ui_motion.js');
    
    state.notifications = state.notifications.filter(n => {
        if (!n.toastId) return n.life > 0; // 兼容旧的通知
        
        if (!isToastAlive(n.toastId)) {
            return false; // 动画结束，移除
        }
        
        const transform = getToastTransform(n.toastId);
        const y = 200 + transform.y;
        
        ctx.save();
        ctx.globalAlpha = transform.alpha;
        ctx.fillStyle='rgba(0,0,0,0.8)'; 
        ctx.beginPath(); 
        ctx.roundRect(screenWidth/2-120, y, 240, 40, 10); 
        ctx.fill(); 
        ctx.fillStyle='#FFF'; 
        ctx.font="bold 16px Arial"; 
        ctx.textAlign='center'; 
        ctx.fillText(n.text, screenWidth/2, y + 20);
        ctx.restore();
        
        return true; // 保留
    });
}

function drawGameOver() { 
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(0, 0, screenWidth, screenHeight); 
    const gameOver = getGameOverLayout();
    const fail = gameOver.fail;
    let cx = screenWidth / 2; let cy = screenHeight / 2; 
    drawSafe(IMG.fail, fail.x, fail.y, fail.w, fail.h); 
    ctx.textAlign = 'center'; 
    drawText("资金链断裂，生态失控", cx, cy + 50, 20, '#FFF', {stroke:true, strokeWidth:3, strokeColor:'#333'}); 
    drawText(`负债: ¥${Math.abs(state.money).toFixed(2)}`, cx, cy + 90, 24, '#FF5252', {stroke:true, strokeWidth:3, strokeColor:'#FFF'}); 
    
    // ✅ [战术统计系统] 在失败页面也显示战术总结
    const tacticY = fail.y + fail.h + 20;
    drawTacticSummary(ctx, fail.x + 20, tacticY, true); // 第三个参数表示失败模式
    
    // 重新开始按钮
    const restartBtn = gameOver.restartButton;
    drawPrettyButton({
        x: restartBtn.x, y: restartBtn.y, w: restartBtn.w, h: restartBtn.h,
        text: "重新开始",
        colorType: 'orange',
        r: restartBtn.h/2
    });
}

function drawLevelUp() { 
    ctx.fillStyle='rgba(0,0,0,0.85)'; ctx.fillRect(0,0,screenWidth,screenHeight); 
    const levelUp = getLevelUpLayout();
    const popup = levelUp.popup;
    let w = popup.w, h = popup.h, x = popup.px, y = popup.py; 
    ctx.save(); 
    ctx.fillStyle='#FFF'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill(); 
    ctx.strokeStyle='#FFD54F'; ctx.lineWidth=6; ctx.stroke(); 
    ctx.shadowColor = 'rgba(255, 193, 7, 0.8)'; ctx.shadowBlur = 10; 
    ctx.font = "bold 28px Arial"; ctx.textAlign='center'; 
    let grad = ctx.createLinearGradient(x, y+40, x, y+80); 
    grad.addColorStop(0, '#FFA000'); grad.addColorStop(1, '#FF6F00'); 
    ctx.fillStyle = grad;
    
    // 🟢 [修复] 区分通关弹窗和普通升级弹窗
    const title = state.isLevelClear ? "🏁 关卡完成!" : "⭐ 恭喜升级!";
    ctx.fillText(title, screenWidth/2, y + 50); 
    ctx.shadowBlur = 0; 
    
    // 🟢 [修复] 显示当前关卡名和下一关名
    let info = state.levelInfo;
    let currentLevelName = state.levelConfig?.name || info?.name || `关卡 ${state.level}`;
    ctx.fillStyle = '#3E2723'; ctx.font = "bold 26px Arial"; 
    ctx.fillText(currentLevelName, screenWidth/2, y + 100);
    
    // 显示下一关名（如果是通关弹窗）
    if (state.isLevelClear) {
        const { getLevelsFresh } = require('./levels_config.js');
        const LEVELS_FRESH = getLevelsFresh();
        if (LEVELS_FRESH && LEVELS_FRESH.length > 0) {
            let nextIndex = (state.levelIndex ?? 0) + 1;
            if (nextIndex >= LEVELS_FRESH.length) {
                nextIndex = 0;  // 回到第一关
            }
            let nextLevel = LEVELS_FRESH[nextIndex];
            if (nextLevel) {
                ctx.fillStyle = '#795548'; ctx.font = "bold 18px Arial";
                ctx.fillText(`下一关: ${nextLevel.name}`, screenWidth/2, y + 140);
            }
        }
    } else {
        ctx.fillStyle = '#795548'; ctx.font = "bold 16px Arial"; 
        ctx.fillText(info?.desc || "", screenWidth/2, y + 140);
    } 
    ctx.beginPath(); ctx.moveTo(x+40, y+160); ctx.lineTo(x+w-40, y+160); ctx.strokeStyle='#EEE'; ctx.lineWidth=2; ctx.stroke(); 
    ctx.fillStyle = '#5D4037'; ctx.font = "15px Arial"; ctx.textAlign = 'left'; 
    let contentY = y + 190; wrapText(info.story, x + 30, contentY, w - 60, 24); 
    
    // 🟢 [批次24] 显示评分（如果是通关弹窗）
    if (state.isLevelClear && state.lastLevelScore) {
        const scoreData = state.lastLevelScore;
        let scoreY = y + 220;
        ctx.font = "bold 16px Arial";
        ctx.textAlign = 'left';
        ctx.fillStyle = '#FF9800';
        ctx.fillText(`🏆 本局评分: ${scoreData.score}`, x + 30, scoreY);
        scoreY += 25;
        
        // 显示是否破纪录
        if (scoreData.isNewRecord) {
            ctx.fillStyle = '#F44336';
            ctx.font = "bold 14px Arial";
            ctx.fillText("🎉 新纪录！", x + 30, scoreY);
            scoreY += 25;
        }
        
        // 显示详细评分（可选，如果空间足够）
        if (scoreData.details) {
            ctx.font = "11px Arial";
            ctx.fillStyle = '#666';
            const details = scoreData.details;
            ctx.fillText(`剩余金币: +${details.moneyScore} | 用时: +${details.timeScore} | 罚款: -${details.finePenalty}`, x + 30, scoreY);
            scoreY += 18;
            ctx.fillText(`卖鸭: +${details.sellScore} | 多样性: +${details.diversityScore}`, x + 30, scoreY);
            scoreY += 20;
        }
    }
    
    // 🟢 [批次23] 显示任务进度（如果有）
    let baseY = y + (state.isLevelClear && state.lastLevelScore ? 320 : 220);
    if (state.quests && state.quests.daily) {
        let questY = baseY;
        ctx.font = "bold 14px Arial";
        ctx.textAlign = 'left';
        ctx.fillStyle = '#4CAF50';
        ctx.fillText("📋 任务进度:", x + 30, questY);
        questY += 25;

        ctx.font = "12px Arial";
        ctx.fillStyle = '#666';
        state.quests.daily.forEach(quest => {
            const progress = state.quests.progress[quest.id] || 0;
            const completed = progress >= quest.target;
            const claimed = state.quests.claimed[quest.id] || false;
            const status = claimed ? '✅ 已领取' : (completed ? '✅ 可领取' : `${progress}/${quest.target}`);
            ctx.fillText(`${quest.desc}: ${status}`, x + 30, questY);
            questY += 20;
        });
        baseY = questY + 10;
    }
    
    // ✅ [战术统计系统] 显示战术总结
    const tacticY = baseY;
    drawTacticSummary(ctx, x + 30, tacticY);
    
    // ✅ [战术成就系统] 显示成就解锁提示
    let achievementY = tacticY + 100;
    if (state._justUnlockedTacticAchievement) {
        const { getTacticTitleName } = require('./config.js');
        const id = state._justUnlockedTacticAchievement;
        const title = getTacticTitleName(id);
        
        ctx.font = "bold 20px Arial";
        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFD700';
        ctx.fillText('🏅 战术成就解锁', x + 30, achievementY);
        
        ctx.font = "bold 26px Arial";
        ctx.fillStyle = '#FF9800';
        ctx.fillText(`「${title}」`, x + 30, achievementY + 30);
        
        ctx.font = "14px Arial";
        ctx.fillStyle = '#666';
        ctx.fillText('你已熟练掌握该战术', x + 30, achievementY + 66);
        
        achievementY += 90;
    }

    const isStack = (state.isLevelClear || (state.modal && state.modal.type === 'levelWin'));
    const continueBtn = isStack ? levelUp.continueButtonStackTop : levelUp.continueButton;
    
    // 🟢 [任务⑨] 如果是通关弹窗，显示三个按钮：下一关、重试、返回大厅
    if (isStack) {
        // 下一关按钮
        drawPrettyButton({
            x: continueBtn.x, y: continueBtn.y, w: continueBtn.w, h: continueBtn.h,
            text: "下一关",
            colorType: 'green',
            r: continueBtn.h/2
        });
        
        // 重试按钮
        const retryBtn = {
            x: continueBtn.x,
            y: continueBtn.y + continueBtn.h + (levelUp.gap || 15),
            w: continueBtn.w,
            h: continueBtn.h
        };
        drawPrettyButton({
            x: retryBtn.x, y: retryBtn.y, w: retryBtn.w, h: retryBtn.h,
            text: "重试",
            colorType: 'orange',
            r: retryBtn.h/2
        });
        
        // 返回大厅按钮
        const lobbyBtn = {
            x: continueBtn.x,
            y: retryBtn.y + retryBtn.h + (levelUp.gap || 15),
            w: continueBtn.w,
            h: continueBtn.h
        };
        drawPrettyButton({
            x: lobbyBtn.x, y: lobbyBtn.y, w: lobbyBtn.w, h: lobbyBtn.h,
            text: "返回大厅",
            colorType: 'blue',
            r: lobbyBtn.h/2
        });
    } else {
        // 普通升级弹窗：只显示继续按钮
        drawPrettyButton({
            x: continueBtn.x, y: continueBtn.y, w: continueBtn.w, h: continueBtn.h,
            text: "继续挑战",
            colorType: 'green',
            r: continueBtn.h/2
        });
    }
    
    ctx.restore();
}

/**
 * ✅ [战术统计系统] 绘制战术总结
 * @param {CanvasRenderingContext2D} ctx - 画布上下文
 * @param {number} x - 起始x坐标
 * @param {number} y - 起始y坐标
 * @param {boolean} isFailed - 是否失败模式（显示建议）
 */
function drawTacticSummary(ctx, x, y, isFailed = false) {
    if (!state.tacticStats) {
        return;
    }
    
    const main = state.tacticStats.main;
    
    // 如果没有主战术，显示提示
    if (!main) {
        ctx.font = "bold 16px Arial";
        ctx.textAlign = 'left';
        ctx.fillStyle = '#999';
        ctx.fillText('未采用明确战术', x, y);
        ctx.font = "14px Arial";
        ctx.fillStyle = '#999';
        ctx.fillText('尝试在买鸭时选择战术卡', x, y + 24);
        return;
    }
    
    // 获取战术配置
    const levelConf = state.levelConfig || {};
    const tactics = levelConf.shopTactics || [];
    const tactic = tactics.find(t => t.id === main);
    
    if (!tactic) {
        return;
    }
    
    const stat = state.tacticStats.used[main] || { income: 0, expense: 0, actions: 0 };
    const net = stat.income - stat.expense;
    
    // 标题
    ctx.font = "bold 18px Arial";
    ctx.textAlign = 'left';
    ctx.fillStyle = isFailed ? '#F44336' : '#2196F3';
    ctx.fillText(`本关采用战术：${tactic.title}`, x, y);
    
    // 描述
    ctx.font = "14px Arial";
    ctx.fillStyle = '#666';
    ctx.fillText(tactic.desc, x, y + 24);
    
    // 净收益
    ctx.font = "15px Arial";
    ctx.fillStyle = net >= 0 ? '#4CAF50' : '#F44336';
    const netText = `战术净收益：${net.toFixed(1)}（收入 ${stat.income.toFixed(1)} / 支出 ${stat.expense.toFixed(1)}）`;
    ctx.fillText(netText, x, y + 50);
    
    // 关键操作次数
    let nextY = y + 50;
    if (stat.actions > 0) {
        ctx.font = "13px Arial";
        ctx.fillStyle = '#999';
        ctx.fillText(`关键操作次数：${stat.actions}`, x, nextY + 22);
        nextY += 22;
    }
    
    // 失败模式：显示建议
    if (isFailed && net < 0) {
        // 找到其他战术作为建议
        const otherTactics = tactics.filter(t => t.id !== main);
        if (otherTactics.length > 0) {
            // 优先推荐"稳健发育"类型的战术
            const safeTactic = otherTactics.find(t => 
                t.tags && (t.tags.includes('稳定') || t.tags.includes('稳健') || t.tags.includes('低风险'))
            ) || otherTactics[0];
            
            ctx.font = "13px Arial";
            ctx.fillStyle = '#FF9800';
            ctx.fillText(`建议改用【${safeTactic.title}】`, x, nextY + 22);
        }
    }
}

function drawPause() { 
    try { 
        const paused = getPausedLayout();
        const popup = paused.popup;
        drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "设 置 & 菜 单"); 
        let musicColor = state.settings.bgm ? 'green' : 'orange'; 
        let musicText = state.settings.bgm ? "🎵 音乐: 开" : "🎵 音乐: 关"; 
        const musicBtn = paused.musicButton;
        drawPrettyButton({ x: musicBtn.x, y: musicBtn.y, w: musicBtn.w, h: musicBtn.h, text: musicText, colorType: musicColor, r: 12 }); 
        
        let audioColor = state.settings.audio ? 'green' : 'orange'; 
        let audioText = state.settings.audio ? "🔊 音效: 开" : "🔊 音效: 关"; 
        const audioBtn = paused.audioButton;
        drawPrettyButton({ x: audioBtn.x, y: audioBtn.y, w: audioBtn.w, h: audioBtn.h, text: audioText, colorType: audioColor, r: 12 }); 
        
        const resumeBtn = paused.resumeButton;
        drawPrettyButton({ x: resumeBtn.x, y: resumeBtn.y, w: resumeBtn.w, h: resumeBtn.h, text: "回到游戏", colorType: 'blue', r: 14 }); 
        const saveExitBtn = paused.saveExitButton;
        drawPrettyButton({ x: saveExitBtn.x, y: saveExitBtn.y, w: saveExitBtn.w, h: saveExitBtn.h, text: "保存并退出", colorType: 'blue', r: 14 }); 
        const resetBtn = paused.resetButton;
        drawPrettyButton({ x: resetBtn.x, y: resetBtn.y, w: resetBtn.w, h: resetBtn.h, text: "🔄 重置进度", colorType: 'blue', r: 14 }); 
        const hardResetBtn = paused.hardResetButton;
        drawPrettyButton({ x: hardResetBtn.x, y: hardResetBtn.y, w: hardResetBtn.w, h: hardResetBtn.h, text: "⚠️ 重置账号", colorType: 'orange', r: 14 }); // 危险操作使用橙色
        
        // 🟢 [批次15/17] 模式切换和关卡分享码按钮 - 已隐藏（功能未完成）
        // const modeSwitchBtn = paused.modeSwitchButton;
        // const modeText = state.gameMode === 'campaign' ? '闯关' : (state.gameMode === 'endless' ? '无尽' : '每日');
        // drawPrettyButton({ x: modeSwitchBtn.x, y: modeSwitchBtn.y, w: modeSwitchBtn.w, h: modeSwitchBtn.h, text: `模式: ${modeText}`, colorType: 'blue', r: 12 });
        
        // 🟢 [已删除] 关卡码和研究面板功能已移除
        
        // 🟢 [已删除] 关卡码功能已移除
    } catch(e) { console.error(e); state.scene = 'playing'; }
}

function drawSettingsModal() {
    const layout = getSettingsLayout();
    const { popup, musicButton, audioButton, resumeButton, saveExitButton, resetButton, hardResetButton, closeButton } = layout;
    const settings = state.settings || { bgm: true, audio: true };

    ctx.save();
    const overlay = ctx.createLinearGradient(0, 0, 0, screenHeight);
    overlay.addColorStop(0, 'rgba(2,8,28,0.95)');
    overlay.addColorStop(0.5, 'rgba(3,16,48,0.8)');
    overlay.addColorStop(1, 'rgba(1,4,10,0.95)');
    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    ctx.restore();

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    const panelGrad = ctx.createLinearGradient(popup.px, popup.py, popup.px, popup.py + popup.h);
    panelGrad.addColorStop(0, '#E5F3FF');
    panelGrad.addColorStop(1, '#CFDFEE');
    ctx.fillStyle = panelGrad;
    ctx.beginPath();
    ctx.roundRect(popup.px, popup.py, popup.w, popup.h, 32);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(popup.px + 0.5, popup.py + 0.5, popup.w - 1, popup.h - 1, 32);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    const highlight = ctx.createLinearGradient(popup.px, popup.py, popup.px, popup.py + 150);
    highlight.addColorStop(0, 'rgba(255,255,255,0.9)');
    highlight.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.roundRect(popup.px + 20, popup.py + 24, popup.w - 40, 108, 28);
    ctx.fill();
    ctx.restore();

    const iconX = popup.px + 70;
    const iconY = popup.py + 90;
    ctx.save();
    const glow = ctx.createRadialGradient(iconX, iconY, 0, iconX, iconY, 48);
    glow.addColorStop(0, '#E6F6FF');
    glow.addColorStop(0.6, '#7DB8FF');
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(iconX, iconY, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#0D356E';
    ctx.beginPath();
    ctx.arc(iconX, iconY, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DDEFFF';
    ctx.beginPath();
    ctx.arc(iconX, iconY, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.font = '700 18px "Arial Rounded MT Bold", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0F3C78';
    ctx.fillText('设置 & 菜单', popup.px + popup.w / 2, iconY);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(15,60,120,0.25)';
    ctx.fillRect(popup.px + popup.w / 2 - 70, iconY + 24, 140, 3);
    ctx.restore();

    function drawToggleButton(rect, text, isOn) {
        const topColor = isOn ? '#A8EF64' : '#F0F0F0';
        const bottomColor = isOn ? '#45B332' : '#BEC5D6';
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.25)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 6;
        const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
        grad.addColorStop(0, topColor);
        grad.addColorStop(1, bottomColor);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(rect.x, rect.y, rect.w, rect.h, rect.h / 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        const highlight = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h / 2);
        highlight.addColorStop(0, 'rgba(255,255,255,0.75)');
        highlight.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = highlight;
        ctx.beginPath();
        ctx.roundRect(rect.x, rect.y, rect.w, rect.h, rect.h / 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.roundRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1, rect.h / 2);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.font = '700 14px "Arial Rounded MT Bold", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(text, rect.x + rect.w / 2, rect.y + rect.h / 2);
        ctx.restore();
    }

    function drawActionButton(rect, text, colors, textColor = '#FFFFFF') {
        const radius = 26;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.28)';
        ctx.shadowBlur = 20;
        ctx.shadowOffsetY = 10;
        const buttonGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
        buttonGrad.addColorStop(0, colors.top);
        buttonGrad.addColorStop(1, colors.bottom);
        ctx.fillStyle = buttonGrad;
        ctx.beginPath();
        ctx.roundRect(rect.x, rect.y, rect.w, rect.h, radius);
        ctx.fill();
        ctx.restore();

        ctx.save();
        const highlight = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h / 2);
        highlight.addColorStop(0, 'rgba(255,255,255,0.72)');
        highlight.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = highlight;
        ctx.beginPath();
        ctx.roundRect(rect.x, rect.y, rect.w, rect.h, radius);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.roundRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1, radius);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.font = '700 24px "Arial Rounded MT Bold", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = textColor;
        ctx.fillText(text, rect.x + rect.w / 2, rect.y + rect.h / 2);
        ctx.restore();
    }

    const blueColors = { top: '#5AB4FF', bottom: '#1E88E5' };
    drawToggleButton(musicButton, `🎵 音乐：${settings.bgm ? '开' : '关'}`, settings.bgm);
    drawToggleButton(audioButton, `🔊 音效：${settings.audio ? '开' : '关'}`, settings.audio);
    drawActionButton(resumeButton, '回到游戏', blueColors);
    drawActionButton(saveExitButton, '保存并退出', blueColors);
    drawActionButton(resetButton, '🔄 重置进度', blueColors);
    drawActionButton(hardResetButton, '⚠️ 重置账号', { top: '#FFD54F', bottom: '#FFB300' }, '#3E2700');

    const closeCenterX = closeButton.x + closeButton.w / 2;
    const closeCenterY = closeButton.y + closeButton.h / 2;
    const closeRadius = closeButton.w / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(255,82,82,0.35)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 6;
    const closeGrad = ctx.createRadialGradient(closeCenterX, closeCenterY, 0, closeCenterX, closeCenterY, closeRadius);
    closeGrad.addColorStop(0, '#FFFFFF');
    closeGrad.addColorStop(1, '#FF8A80');
    ctx.fillStyle = closeGrad;
    ctx.beginPath();
    ctx.arc(closeCenterX, closeCenterY, closeRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#D50000';
    const crossOffset = closeRadius * 0.5;
    ctx.beginPath();
    ctx.moveTo(closeCenterX - crossOffset, closeCenterY - crossOffset);
    ctx.lineTo(closeCenterX + crossOffset, closeCenterY + crossOffset);
    ctx.moveTo(closeCenterX + crossOffset, closeCenterY - crossOffset);
    ctx.lineTo(closeCenterX - crossOffset, closeCenterY + crossOffset);
    ctx.stroke();
    ctx.restore();
}

function drawLivestockPopup() {
    const popup = getPopupLayout('livestock');
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "📋 养殖档案");
    let counts = { male: 0, female: 0, goose: 0 };
    // 🟢 [出战限制] 只统计在水面的鸭子
    if (state.ducks) state.ducks.forEach(d => { if (!d.onField) return; if (d.type === 'goose') counts.goose++; else if (d.type === 'male') counts.male++; else if (d.type === 'female') counts.female++; });
    
    // 🟢 [公鸭光环] 计算公鸭对母鸭的加成
    const maleAuraBonus = Math.min(0.20, counts.male * 0.05); // 每只公鸭+5%，最高20%
    const maleAuraPercent = Math.round(maleAuraBonus * 100);
    
    let items = [ 
        { icon: IMG.icon_duck_male, name: "公鸭", count: counts.male, bonus: null },
        { icon: IMG.icon_duck_female, name: "母鸭", count: counts.female, bonus: counts.male > 0 ? `+${maleAuraPercent}%` : null },
        { icon: IMG.black_swan, name: "黑天鹅", count: counts.goose, bonus: null }
    ];
    let itemW = 90, itemH = 120, gap = 10; let startX = popup.px + 15; let listY = popup.py + 80;
    items.forEach((it, i) => {
        let row = Math.floor(i / 3), col = i % 3; let ix = startX + col * (itemW + gap); let iy = listY + row * (itemH + gap);
        ctx.fillStyle = it.warning ? '#FFEBEE' : '#FFF3E0'; ctx.beginPath(); ctx.roundRect(ix, iy, itemW, itemH, 10); ctx.fill(); ctx.strokeStyle = it.warning ? '#EF5350' : '#E0E0E0'; ctx.stroke();
        if (it.icon && it.icon.complete) drawSafe(it.icon, ix + (itemW-50)/2, iy + 15, 50, 50);
        ctx.textAlign = 'center'; ctx.fillStyle = '#333'; ctx.font = "bold 14px Arial"; ctx.fillText(it.name, ix + itemW/2, iy + 80);
        ctx.fillStyle = it.warning ? '#D32F2F' : '#2196F3'; ctx.font = "14px Arial"; ctx.fillText(`${it.count} 只`, ix + itemW/2, iy + 100);
        
        // 🟢 [公鸭光环] 显示母鸭的产蛋加成
        if (it.bonus) {
            ctx.fillStyle = '#4CAF50'; ctx.font = "bold 11px Arial";
            ctx.fillText(`产蛋效率${it.bonus}`, ix + itemW/2, iy + 115);
        }
    });
}

// 🟢 [指令9.2] 仓库弹窗：两个Tab（仓库 | 订单）
function drawWarehousePopup() {
    const warehouse = getWarehouseLayout();
    const popup = warehouse.popup;
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "📦 生鲜仓库");
    
    // 🟢 [指令9.2] Tab切换
    const currentTab = state.warehouseTab || 'inventory';
    const tabY = popup.py + 60;
    const tabH = 36;
    const tabW = (popup.w - 40) / 2;
    const tabX0 = popup.px + 20;
    const tabs = [
        { id: 'inventory', title: '📦 仓库' },
        { id: 'orders', title: '📋 订单' }
    ];
    
    tabs.forEach((tab, idx) => {
        const tabX = tabX0 + idx * (tabW + 10);
        const isActive = currentTab === tab.id;
        drawPrettyButton({
            x: tabX, y: tabY, w: tabW, h: tabH,
            text: tab.title,
            colorType: isActive ? 'blue' : 'gray',
            r: 8
        });
    });
    
    const contentY = tabY + tabH + 15;
    const contentH = popup.h - (contentY - popup.py) - 80;
    
    if (currentTab === 'inventory') {
        drawWarehouseInventoryTab(popup, contentY, contentH);
    } else {
        drawWarehouseOrdersTab(popup, contentY, contentH);
    }
}

// 🟢 [指令9.2] 仓库Tab：展示库存 + "一键交付（如果满足订单）"
function drawWarehouseInventoryTab(popup, startY, contentH) {
    const wh = state.warehouse;
    const startX = popup.px + 20;
    const itemW = 140;
    const itemH = 95;
    const gapX = 10;
    const gapY = 8;
    
    // 库存商品列表
    const items = [
        { 
            name: "普通鸭蛋", 
            count: wh.egg_normal || 0, 
            icon: IMG.icon_egg, // 使用图片替代emoji
            price: CONF.PRICE_EGG,
            color: '#4CAF50'
        },
        { 
            name: "黄金鸭蛋", 
            count: wh.egg_golden || 0, 
            icon: IMG.icon_g_egg, // 使用图片替代emoji
            price: CONF.PRICE_SWAN_EGG,
            color: '#FFD700'
        }
    ];
    
    let currentY = startY;
    items.forEach((it, i) => {
        const col = i % 2;
        const ix = startX + col * (itemW + gapX);
        const iy = currentY;
        
        // 背景卡片
        ctx.fillStyle = '#F5F5F5';
        ctx.beginPath();
        ctx.roundRect(ix, iy, itemW, itemH, 10);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = it.count > 0 ? '#4CAF50' : '#E0E0E0';
        ctx.stroke();
        
        // 数量角标
        if (it.count > 0) {
            const badgeX = ix + itemW - 8;
            const badgeY = iy + 8;
            ctx.fillStyle = it.color;
            ctx.beginPath();
            ctx.arc(badgeX, badgeY, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFF';
            ctx.font = "bold 11px Arial";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(it.count, badgeX, badgeY);
        }
        
        // 图标（使用图片替代emoji）
        const iconSize = 32;
        const iconX = ix + itemW / 2 - iconSize / 2;
        const iconY = iy + 15; // 上移5px，为文字留出更多空间
        if (it.icon && it.icon.complete) {
            drawSafe(it.icon, iconX, iconY, iconSize, iconSize);
        } else {
            // 回退到emoji（如果图片未加载）
            ctx.font = "32px Arial";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(it.icon === IMG.icon_egg ? "🥚" : "💎", ix + itemW / 2, iy + 30);
        }
        
        // 名称（增加与图标的间距）
        ctx.font = "bold 13px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = '#5D4037';
        ctx.fillText(it.name, ix + itemW / 2, iy + 60); // 从55改为60，增加5px间距
        
        // 价格
        const totalValue = it.count * it.price;
        ctx.font = "12px Arial";
        ctx.fillStyle = '#FF9800';
        ctx.fillText(`¥${totalValue.toFixed(1)}`, ix + itemW / 2, iy + 75);
        
        if (i % 2 === 1) currentY += itemH + gapY;
    });
    
    // 🟢 [指令9.2] "一键交付"按钮（如果满足订单）
    const { canDeliverOrder } = require('./orders.js');
    const orders = state.orders || [];
    const canDeliverAny = orders.some(order => canDeliverOrder(order, wh));
    
    // ✅ [修复错误] 从getWarehouseLayout获取按钮布局
    const warehouseLayout = getWarehouseLayout();
    const deliverBtnY = popup.py + popup.h - 60;
    const deliverBtn = warehouseLayout.sellButton; // 复用布局
    
    drawPrettyButton({
        x: deliverBtn.x, y: deliverBtn.y, w: deliverBtn.w, h: deliverBtn.h,
        text: canDeliverAny ? "✅ 一键交付" : "一键出售",
        subText: canDeliverAny ? "满足订单优先" : "全部出售",
        colorType: canDeliverAny ? 'green' : 'orange',
        disabled: (wh.egg_normal || 0) + (wh.egg_golden || 0) === 0,
        r: 14
    });
}

// 🟢 [指令9.2] 订单Tab：展示当前 1-3 个订单
function drawWarehouseOrdersTab(popup, startY, contentH) {
    const orders = state.orders || [];
    const wh = state.warehouse;
    const { canDeliverOrder, deliverOrder } = require('./orders.js');
    const { earn } = require('./economy.js');
    const { spawnCoin, spawnSpark } = require('./particles.js');
    const { getCoinUIAnchor } = require('./ui_layout.js');
    const { getRightIconLayout } = require('./ui_layout.js');
    
    if (orders.length === 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#9E9E9E';
        ctx.font = "14px Arial";
        ctx.fillText("暂无订单", popup.px + popup.w / 2, startY + contentH / 2);
        return;
    }
    
    const orderH = 120;
    const gapY = 10;
    const startX = popup.px + 20;
    const orderW = popup.w - 40;
    
    orders.forEach((order, idx) => {
        const orderY = startY + idx * (orderH + gapY);
        const canDeliver = canDeliverOrder(order, wh);
        
        // 订单卡片背景
        ctx.fillStyle = canDeliver ? '#E8F5E9' : '#F5F5F5';
        ctx.beginPath();
        ctx.roundRect(startX, orderY, orderW, orderH, 12);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = canDeliver ? '#4CAF50' : '#E0E0E0';
        ctx.stroke();
        
        // 订单需求
        ctx.font = "bold 14px Arial";
        ctx.textAlign = 'left';
        ctx.fillStyle = '#5D4037';
        ctx.fillText(`订单 #${idx + 1}`, startX + 15, orderY + 25);
        
        const requires = order.requires || {};
        // 使用图片显示需求
        let reqX = startX + 15;
        const reqIconSize = 16;
        const reqIconY = orderY + 45;
        ctx.font = "12px Arial";
        ctx.fillStyle = '#757575';
        ctx.textAlign = 'left';
        ctx.fillText('需求: ', reqX, orderY + 50);
        reqX += 40;
        
        if (requires.egg_normal > 0) {
            if (IMG.icon_egg && IMG.icon_egg.complete) {
                drawSafe(IMG.icon_egg, reqX, reqIconY, reqIconSize, reqIconSize);
            } else {
                ctx.fillText("🥚", reqX, orderY + 50);
            }
            ctx.fillText(` ${requires.egg_normal}`, reqX + reqIconSize + 2, orderY + 50);
            reqX += reqIconSize + 25;
        }
        if (requires.egg_golden > 0) {
            if (requires.egg_normal > 0) {
                ctx.fillText(' + ', reqX, orderY + 50);
                reqX += 20;
            }
            if (IMG.icon_g_egg && IMG.icon_g_egg.complete) {
                drawSafe(IMG.icon_g_egg, reqX, reqIconY, reqIconSize, reqIconSize);
            } else {
                ctx.fillText("💎", reqX, orderY + 50);
            }
            ctx.fillText(` ${requires.egg_golden}`, reqX + reqIconSize + 2, orderY + 50);
        }
        
        // 奖励
        ctx.font = "bold 13px Arial";
        ctx.fillStyle = '#FF9800';
        ctx.fillText(`奖励: ¥${order.rewardMoney.toFixed(2)}`, startX + 15, orderY + 75);
        
        // 交付按钮
        const btnX = startX + orderW - 100;
        const btnY = orderY + 20;
        const btnW = 80;
        const btnH = 35;
        
        drawPrettyButton({
            x: btnX, y: btnY, w: btnW, h: btnH,
            text: canDeliver ? "交付" : "不足",
            colorType: canDeliver ? 'green' : 'gray',
            disabled: !canDeliver,
            r: 8
        });
        
        // 库存状态（使用图片显示）
        const hasNormal = (wh.egg_normal || 0) >= (requires.egg_normal || 0);
        const hasGolden = (wh.egg_golden || 0) >= (requires.egg_golden || 0);
        
        ctx.font = "11px Arial";
        ctx.fillStyle = hasNormal && hasGolden ? '#4CAF50' : '#F44336';
        ctx.textAlign = 'left';
        
        if (hasNormal && hasGolden) {
            ctx.fillText("✅ 可交付", startX + 15, orderY + 95);
        } else {
            let statusX = startX + 15;
            ctx.fillText('库存: ', statusX, orderY + 95);
            statusX += 40;
            
            // 普通鸭蛋
            const statusIconSize = 14;
            const statusIconY = orderY + 88;
            if (IMG.icon_egg && IMG.icon_egg.complete) {
                drawSafe(IMG.icon_egg, statusX, statusIconY, statusIconSize, statusIconSize);
            } else {
                ctx.fillText("🥚", statusX, orderY + 95);
            }
            ctx.fillText(`${wh.egg_normal || 0}/${requires.egg_normal || 0}`, statusX + statusIconSize + 2, orderY + 95);
            statusX += statusIconSize + 35;
            
            // 黄金鸭蛋
            ctx.fillText(' ', statusX, orderY + 95);
            statusX += 5;
            if (IMG.icon_g_egg && IMG.icon_g_egg.complete) {
                drawSafe(IMG.icon_g_egg, statusX, statusIconY, statusIconSize, statusIconSize);
            } else {
                ctx.fillText("💎", statusX, orderY + 95);
            }
            ctx.fillText(`${wh.egg_golden || 0}/${requires.egg_golden || 0}`, statusX + statusIconSize + 2, orderY + 95);
        }
    });
}

function drawDogPopup() {
    const dog = getDogPopupLayout();
    const popup = dog.popup;
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "🐕 忠诚卫士");
    drawSafe(IMG.dog, popup.px + popup.w/2 - 40, popup.py + 70, 80, 80);
    ctx.textAlign = 'center'; ctx.fillStyle = '#5D4037'; ctx.font = "16px Arial"; ctx.fillText("大黄正在守护鱼塘...", screenWidth/2, popup.py + 170);
    ctx.fillStyle = '#999'; ctx.font = "12px Arial"; ctx.fillText(`每5秒消耗狗粮 ¥${CONF.DOG_FEE}`, screenWidth/2, popup.py + 190);
        drawPrettyButton({
        x: (screenWidth - 120)/2, y: popup.py + popup.h - 60, w: 120, h: 40,
        text: "解雇大黄",
        colorType: 'orange', // 危险操作使用橙色
        r: 20
    });
}

// 🎨 全新剧情引导页
function drawStoryPopup(title, text) {
    ctx.save();
    
    const story = getStoryLayout();
    const popup = story.popup;
    let w = popup.w, h = popup.h, x = popup.px, y = popup.py;
    
    // 半透明背景遮罩
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    
    // 卡片背景 - 奶油色带圆角
    let cardGrad = ctx.createLinearGradient(x, y, x, y + h);
    cardGrad.addColorStop(0, '#FFF8E1');
    cardGrad.addColorStop(0.3, '#FFFDF7');
    cardGrad.addColorStop(1, '#FFF3E0');
    ctx.fillStyle = cardGrad;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 24); ctx.fill();
    
    // 卡片边框
    ctx.strokeStyle = '#BCAAA4';
    ctx.lineWidth = 3;
    ctx.stroke();
    
    // 标题区域（不用深色装饰条，改用更美观的设计）
    let headerH = 55;
    
    // 标题 - 使用深棕色，更清晰
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = "bold 24px Arial";
    // 标题描边
    ctx.strokeStyle = '#8D6E63';
    ctx.lineWidth = 4;
    ctx.strokeText(title, screenWidth/2, y + headerH/2 + 5);
    // 标题填充
    ctx.fillStyle = '#5D4037';
    ctx.fillText(title, screenWidth/2, y + headerH/2 + 5);
    
    // 标题下划线装饰
    ctx.strokeStyle = '#BCAAA4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 40, y + headerH);
    ctx.lineTo(x + w - 40, y + headerH);
    ctx.stroke();
    
    // 关闭按钮
    const closeBtn = story.closeButton;
    ctx.fillStyle = '#EF5350';
    ctx.beginPath(); ctx.arc(closeBtn.x + 15, closeBtn.y + 18, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#C62828';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FFF';
    ctx.font = "bold 18px Arial";
    ctx.fillText("×", closeBtn.x + 15, closeBtn.y + 19);
    
    // 内容区域 - 带内边距的文本框
    let contentX = x + 30;
    let contentY = y + headerH + 20;
    let contentW = w - 60;
    let contentH = h - headerH - 115;
    
    // 内容背景
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.roundRect(contentX - 10, contentY - 10, contentW + 20, contentH + 20, 12); ctx.fill();
    ctx.strokeStyle = '#E0E0E0';
    ctx.lineWidth = 1;
    ctx.stroke();
    
    // 文字内容
    ctx.fillStyle = '#4E342E';
    ctx.font = "16px Arial";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    wrapText(text, contentX, contentY, contentW, 28);
    
    // 底部按钮
    const confirmBtn = story.confirmButton;
    drawPrettyButton({
        x: confirmBtn.x, y: confirmBtn.y, w: confirmBtn.w, h: confirmBtn.h,
        text: "确定",
        colorType: 'blue',
        r: confirmBtn.h / 2
    });
    
    ctx.restore();
}

function drawRoastPopup() { drawWarehousePopup(); }

function drawRankPopup() {
    ctx.save();
    
    const rank = getRankLayout();
    const popup = rank.popup;
    let w = popup.w, h = popup.h, x = popup.px, y = popup.py;
    
    // 半透明背景
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    
    // 卡片背景 - 渐变
    let cardGrad = ctx.createLinearGradient(x, y, x, y + h);
    cardGrad.addColorStop(0, '#FFF8E1');
    cardGrad.addColorStop(1, '#FFE0B2');
    ctx.fillStyle = cardGrad;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill();
    
    // 卡片边框
    ctx.strokeStyle = '#D7CCC8';
    ctx.lineWidth = 3;
    ctx.stroke();
    
    // 标题
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = "bold 22px Arial";
    ctx.fillStyle = '#5D4037';
    ctx.fillText("🏆 排行榜", screenWidth/2, y + 35);
    
    // 关闭按钮
    const closeBtn = rank.closeButton;
    ctx.fillStyle = '#EF5350';
    ctx.beginPath(); ctx.arc(closeBtn.x + 10, closeBtn.y + 10, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#C62828';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FFF';
    ctx.font = "bold 18px Arial";
    ctx.fillText("×", closeBtn.x + 10, closeBtn.y + 11);
    
    // Tab 切换按钮
    let tabY = rank.tabY;
    let tabW = rank.tabW;
    let tabH = rank.tabH;
    let tab1X = rank.tab1X;
    let tab2X = rank.tab2X;
    
    let isFriendTab = state.rankTab === 'friend';
    
    // 好友排行 Tab
    ctx.fillStyle = isFriendTab ? '#FF9800' : '#E0E0E0';
    ctx.beginPath(); ctx.roundRect(tab1X, tabY, tabW, tabH, [tabH/2, 0, 0, tabH/2]); ctx.fill();
    if (isFriendTab) {
        ctx.strokeStyle = '#E65100'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(tab1X, tabY, tabW, tabH, [tabH/2, 0, 0, tabH/2]); ctx.stroke();
    }
    ctx.font = "bold 14px Arial";
    // 选中时用深色文字+描边，未选中用灰色
    if (isFriendTab) {
        ctx.strokeStyle = '#E65100'; ctx.lineWidth = 3;
        ctx.strokeText("好友排行", tab1X + tabW/2, tabY + tabH/2);
        ctx.fillStyle = '#FFF';
    } else {
        ctx.fillStyle = '#666';
    }
    ctx.fillText("好友排行", tab1X + tabW/2, tabY + tabH/2);
    
    // 全网排行 Tab
    ctx.fillStyle = !isFriendTab ? '#FF9800' : '#E0E0E0';
    ctx.beginPath(); ctx.roundRect(tab2X, tabY, tabW, tabH, [0, tabH/2, tabH/2, 0]); ctx.fill();
    if (!isFriendTab) {
        ctx.strokeStyle = '#E65100'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(tab2X, tabY, tabW, tabH, [0, tabH/2, tabH/2, 0]); ctx.stroke();
    }
    ctx.font = "bold 14px Arial";
    if (!isFriendTab) {
        ctx.strokeStyle = '#E65100'; ctx.lineWidth = 3;
        ctx.strokeText("全网排行", tab2X + tabW/2, tabY + tabH/2);
        ctx.fillStyle = '#FFF';
    } else {
        ctx.fillStyle = '#666';
    }
    ctx.fillText("全网排行", tab2X + tabW/2, tabY + tabH/2);
    
    // 内容区域
    let contentY = rank.contentY;
    let contentH = rank.contentH;
    
    // 内容背景
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.roundRect(x + 12, contentY, w - 24, contentH, 12); ctx.fill();
    
    if (isFriendTab) {
        // 好友排行榜 - 使用开放数据域
        try {
            let openDataContext = wx.getOpenDataContext(); 
            let sharedCanvas = openDataContext.canvas;
            if (sharedCanvas) {
                ctx.drawImage(sharedCanvas, x + 15, contentY + 5, w - 30, contentH - 10);
            }
        } catch(e) {
            ctx.fillStyle = '#999';
            ctx.font = "14px Arial";
            ctx.fillText("加载好友数据中...", screenWidth/2, contentY + contentH/2);
        }
    } else {
        // 全网排行榜
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 12, contentY, w - 24, contentH);
        ctx.clip();
        
        let rankData = state.rankData || [];
        let itemH = 60;  // 增加行高
        let scrollY = state.rankScroll || 0;
        
        if (rankData.length === 0) {
            ctx.fillStyle = '#9E9E9E';
            ctx.font = "15px Arial";
            ctx.textAlign = 'center';
            ctx.fillText("暂无数据", screenWidth/2, contentY + contentH/2 - 10);
            ctx.fillText("点击下方按钮同步分数", screenWidth/2, contentY + contentH/2 + 15);
        } else {
            rankData.forEach((item, i) => {
                let iy = contentY + 8 + i * itemH + scrollY;
                if (iy < contentY - itemH || iy > contentY + contentH) return;
                
                // 排名背景
                let rowBg = (i % 2 === 0) ? 'rgba(255,248,225,0.9)' : 'rgba(255,255,255,0.9)';
                if (i < 3) rowBg = ['rgba(255,215,0,0.25)', 'rgba(192,192,192,0.25)', 'rgba(205,127,50,0.2)'][i];
                ctx.fillStyle = rowBg;
                ctx.beginPath(); ctx.roundRect(x + 18, iy, w - 36, itemH - 6, 10); ctx.fill();
                
                // 排名数字
                ctx.font = "bold 22px Arial";
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = i < 3 ? ['#FFB300', '#78909C', '#A1887F'][i] : '#9E9E9E';
                ctx.fillText(i + 1, x + 45, iy + itemH/2 - 3);
                
                // 头像
                let avatarSize = 38;
                let avatarX = x + 70;
                let avatarY = iy + (itemH - avatarSize) / 2 - 3;
                
                // 头像背景圆
                ctx.fillStyle = '#E0E0E0';
                ctx.beginPath();
                ctx.arc(avatarX + avatarSize/2, avatarY + avatarSize/2, avatarSize/2, 0, Math.PI * 2);
                ctx.fill();
                
                // 如果有头像URL，尝试绘制（数据库字段是avatar）
                if (item.avatar) {
                    let avatarImg = getAvatarImage(item.avatar);
                    if (avatarImg && avatarImg.complete) {
                        ctx.save();
                        ctx.beginPath();
                        ctx.arc(avatarX + avatarSize/2, avatarY + avatarSize/2, avatarSize/2, 0, Math.PI * 2);
                        ctx.clip();
                        ctx.drawImage(avatarImg, avatarX, avatarY, avatarSize, avatarSize);
                        ctx.restore();
                    }
                } else {
                    // 默认头像图标
                    ctx.fillStyle = '#BDBDBD';
                    ctx.font = "20px Arial";
                    ctx.fillText("👤", avatarX + avatarSize/2, avatarY + avatarSize/2);
                }
                
                // 名字
                ctx.font = "bold 16px Arial";
                ctx.textAlign = 'left';
                ctx.fillStyle = '#3E2723';
                let name = item.name || '匿名玩家';
                if (name.length > 5) name = name.substring(0, 5) + '..';
                ctx.fillText(name, x + 118, iy + itemH/2 - 3);
                
                // 分数
                ctx.font = "bold 18px Arial";
                ctx.textAlign = 'right';
                ctx.fillStyle = '#D32F2F';
                ctx.fillText(`¥${Math.floor(item.score || 0)}`, x + w - 35, iy + itemH/2 - 2);
            });
        }
        ctx.restore();
    }
    
    // 底部按钮/提示
    if (!isFriendTab) {
        // 全网排行显示同步按钮
        const syncBtn = rank.syncButton;
        drawPrettyButton({
            x: syncBtn.x, y: syncBtn.y, w: syncBtn.w, h: syncBtn.h,
            text: "同步我的分数",
            colorType: 'orange',
            r: syncBtn.h/2
        });
    } else {
        ctx.fillStyle = '#9E9E9E';
        ctx.font = "12px Arial";
        ctx.textAlign = 'center';
        ctx.fillText("每周一凌晨自动刷新", screenWidth/2, rank.syncButton.y + 15);
    }
    
    ctx.restore();
}

function drawGuidePopup() {
    const guide = getGuideLayout();
    const popup = guide.popup;
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "📖 新手指南");
    let content = [ "1. ☀️ 调节阳光：", "   拖动底部滑块控制光照。", "2. 🦆 养鸭致富：", "   鸭子吃浮萍产蛋，点击可互动。", "3. 🔪 切割浮萍：", "   手指划过屏幕收割浮萍。", "4. ⚠️ 注意生态：", "   浮萍太少会饿死，太多会罚款！" ];
    let textY = popup.py + 80; ctx.textAlign = 'left';
    content.forEach((line, i) => { ctx.fillStyle = (i % 2 === 0) ? '#5D4037' : '#795548'; ctx.font = (i % 2 === 0) ? "bold 16px Arial" : "14px Arial"; ctx.fillText(line, popup.px + 30, textY); textY += (i % 2 === 0) ? 28 : 38; });
    const okBtn = guide.okButton;
    drawPrettyButton({
        x: okBtn.x, y: okBtn.y, w: okBtn.w, h: okBtn.h,
        text: "我知道了",
        colorType: 'green',
        r: okBtn.h/2
    });
}

// 🐕 [新增] 狗狗离别演出
function drawCutscene() {
    if (!state.cutscene || !state.cutscene.active) return;
    
    ctx.save();
    
    // 背景：尝试绘制 dog_bg，否则使用纯色
    if (IMG.dog_bg && IMG.dog_bg.complete) {
        ctx.drawImage(IMG.dog_bg, 0, 0, screenWidth, screenHeight);
    } else {
        // 渐变背景
        let grad = ctx.createLinearGradient(0, 0, 0, screenHeight);
        grad.addColorStop(0, '#2C3E50');
        grad.addColorStop(1, '#1a1a2e');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, screenWidth, screenHeight);
    }
    
    // 悲伤氛围遮罩
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    
    let stage = state.cutscene.stage;
    let timer = state.cutscene.timer;
    let progress = timer / 90;  // 0-1
    
    // 中心位置
    let cx = screenWidth / 2;
    let cy = screenHeight / 2 - 50;
    let imgSize = 180;
    
    // 渐入动画
    let alpha = Math.min(1, progress * 2);
    ctx.globalAlpha = alpha;
    
    // 绘制狗狗图片
    let dogImg = null;
    let subtitle = '';
    
    if (stage === 1) {
        dogImg = IMG.dog_leave1 || IMG.dog_sit;
        subtitle = '大黄停下了脚步...';
    } else if (stage === 2) {
        dogImg = IMG.dog_leave2 || IMG.dog_run;
        subtitle = '它回头看了一眼...';
    } else if (stage === 3) {
        dogImg = IMG.dog_leave3 || IMG.dog_sleep;
        subtitle = '它消失在了远方...';
        // 第三阶段渐隐
        ctx.globalAlpha = Math.max(0, 1 - progress);
    }
    
    // 绘制狗狗
    if (dogImg && dogImg.complete) {
        drawSafe(dogImg, cx - imgSize/2, cy - imgSize/2, imgSize, imgSize);
    } else {
        // 如果没有图片，用大号emoji代替
        ctx.font = `${imgSize * 0.6}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFF';
        ctx.fillText('🐕', cx, cy);
    }
    
    ctx.globalAlpha = 1;
    
    // 字幕背景
    let subtitleY = cy + imgSize/2 + 40;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.beginPath();
    ctx.roundRect(cx - 150, subtitleY - 20, 300, 50, 10);
    ctx.fill();
    
    // 字幕文字
    ctx.font = 'bold 18px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFF';
    ctx.fillText(subtitle, cx, subtitleY + 5);
    
    // 底部提示
    if (stage < 3) {
        ctx.font = '14px Arial';
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillText('...', cx, screenHeight - 50);
    }
    
    ctx.restore();
}

// 🐕 [新增] 绘制遗弃的狗盆
function drawDogBowl() {
    if (!state.dogBowl || !state.dogBowl.exists) return;
    
    let x = state.dogBowl.x;
    let y = state.dogBowl.y;
    
    ctx.save();
    ctx.translate(x, y);
    
    // 绘制狗盆图片或emoji
    if (IMG.dog_bowl && IMG.dog_bowl.complete) {
        drawSafe(IMG.dog_bowl, -25, -25, 50, 50);
    } else {
        // 用emoji代替
        ctx.font = '36px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.globalAlpha = 0.7;
        ctx.fillText('🥣', 0, 0);
    }
    
    // 悲伤气泡（偶尔显示）
    if (state.frameCount % 180 < 60) {
        ctx.font = '16px Arial';
        ctx.globalAlpha = 0.6;
        ctx.fillText('💔', 15, -20);
    }
    
    ctx.restore();
}

// 🐕 [新增] 更新狗狗弹窗显示体力
function drawDogPopupEnhanced() {
    const dog = getDogPopupLayout();
    const popup = dog.popup;
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "🐕 忠诚卫士");
    
    // 狗狗图片
    drawSafe(IMG.dog, popup.px + popup.w/2 - 40, popup.py + 70, 80, 80);
    
    // 状态信息
    ctx.textAlign = 'center'; 
    ctx.fillStyle = '#5D4037'; 
    ctx.font = "16px Arial"; 
    
    if (state.dog) {
        let energy = Math.floor(state.dog.energy);
        let energyColor = energy > 60 ? '#4CAF50' : (energy > 30 ? '#FFC107' : '#F44336');
        
        ctx.fillText("大黄正在守护鱼塘...", screenWidth/2, popup.py + 170);
        
        // 体力条
        let barW = 200, barH = 20;
        let barX = popup.px + (popup.w - barW) / 2;
        let barY = popup.py + 190;
        
        ctx.fillStyle = '#E0E0E0';
        ctx.beginPath(); ctx.roundRect(barX, barY, barW, barH, 10); ctx.fill();
        
        ctx.fillStyle = energyColor;
        ctx.beginPath(); ctx.roundRect(barX, barY, barW * (energy / 100), barH, 10); ctx.fill();
        
        ctx.fillStyle = '#333';
        ctx.font = "bold 12px Arial";
        ctx.fillText(`体力: ${energy}/100`, screenWidth/2, barY + barH/2 + 1);
        
        // 提示
        ctx.fillStyle = '#9E9E9E';
        ctx.font = "12px Arial";
        if (energy < 40) {
            ctx.fillStyle = '#F44336';
            ctx.fillText("⚠️ 大黄很疲惫，点击它抚摸恢复体力！", screenWidth/2, popup.py + 235);
        } else {
            ctx.fillText("点击大黄可以抚摸它恢复体力", screenWidth/2, popup.py + 235);
        }
        
        ctx.fillStyle = '#999'; 
        ctx.font = "12px Arial"; 
        ctx.fillText(`每5秒消耗狗粮 ¥${CONF.DOG_FEE}`, screenWidth/2, popup.py + 255);
    }
    
    // 抚摸按钮
    const petBtn = dog.petButton;
    drawPrettyButton({
        x: petBtn.x, y: petBtn.y, w: petBtn.w, h: petBtn.h,
        text: "抚摸",
        colorType: 'green',
        r: 18
    });
    
    // 解雇按钮
    const dismissBtn = dog.dismissButton;
    drawPrettyButton({
        x: dismissBtn.x, y: dismissBtn.y, w: dismissBtn.w, h: dismissBtn.h,
        text: "解雇",
        colorType: 'orange', // 危险操作使用橙色
        r: 18
    });
}

/**
 * 🟢 [批次7] 绘制鸭棚弹窗
 */
function drawBarnPopup() {
    const layout = getBarnPopupLayout();
    const popup = layout.popup;
    
    // 绘制弹窗背景
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "🦆 鸭棚");

    // 🟢 [批次E] 顶部 Tab：管理 / 扩建
    if (!state.barnTab) state.barnTab = 'manage';
    const tabY = popup.py + 44;
    const tabH = 34;
    const tabW = (popup.w - 60) / 2;
    const tabX1 = popup.px + 20;
    const tabX2 = tabX1 + tabW + 20;
    drawPrettyButton({ x: tabX1, y: tabY, w: tabW, h: tabH, text: "管理", colorType: state.barnTab === 'manage' ? 'green' : 'gray', r: 18, scale: (state.btnScales && state.btnScales.tab_barn_manage) || 1 });
    drawPrettyButton({ x: tabX2, y: tabY, w: tabW, h: tabH, text: "扩建", colorType: state.barnTab === 'upgrade' ? 'blue' : 'gray', r: 18, scale: (state.btnScales && state.btnScales.tab_barn_upgrade) || 1 });

    // 扩建面板
    if (state.barnTab === 'upgrade') {
        const { getBarnUpgradeInfo } = require('./logic.js');
        const info = getBarnUpgradeInfo();
        const y0 = tabY + tabH + 20;

        ctx.save();
        ctx.font = "bold 18px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(`鸭棚等级 Lv${info.level}`, popup.px + popup.w / 2, y0 + 10);
        ctx.font = "14px Arial";
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillText(`出池上限：${state.maxActiveDucks || (info.current?.maxActiveDucks || 6)}`, popup.px + popup.w / 2, y0 + 40);

        let nextText = info.next ? `下一等级 Lv${info.next.level}：上限 ${info.next.maxActiveDucks}` : '已满级';
        ctx.fillText(nextText, popup.px + popup.w / 2, y0 + 70);
        if (info.next && info.next.effects && info.next.effects.length) {
            const eff = info.next.effects.map(e => {
                if (e === 'autoEgg') return '自动收蛋(占位)';
                if (e === 'overflowFineMinus10') return '水质污染罚款 -10%';
                if (e === 'pollutionPenaltyMinus10') return '污染惩罚 -10%';
                return e;
            }).join(' / ');
            ctx.font = "12px Arial";
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.fillText(`效果：${eff}`, popup.px + popup.w / 2, y0 + 95);
        }
        ctx.restore();

        const btn = { x: popup.px + popup.w / 2 - 90, y: popup.py + popup.h - 78, w: 180, h: 48 };
        const canUpgrade = !!info.next && state.money >= (Number(info.next.price) || 0);
        drawPrettyButton({
            x: btn.x, y: btn.y, w: btn.w, h: btn.h,
            text: info.next ? `扩建 ¥${Number(info.next.price).toFixed(0)}` : '满级',
            colorType: canUpgrade ? 'green' : 'gray',
            r: 18,
            disabled: !canUpgrade
        });
        // input_handler 会用同样坐标判断点击
        return;
    }
    
    // 🟢 推荐配对/一键配队已下线（避免自动买鸭导致误解）
    
    // 初始化分页状态
    if (state.barnPage === undefined) state.barnPage = 0;
    
    // 🟢 [性能优化] 分离水面鸭和棚内鸭（只处理有效的鸭子，避免 null/undefined）
    let fieldDucks = (state.ducks || []).filter(d => d && d.onField === true);
    let barnDucks = (state.ducks || []).filter(d => d && d.onField !== true);
    
    // 🟢 [任务⑯] 排序/筛选功能
    if (!state.barnSort) state.barnSort = 'value'; // 'value' | 'growth' | 'type'
    if (!state.barnFilter) state.barnFilter = 'all'; // 'all' | 'young' | 'prime' | 'old' | 'money' | 'control' | 'env' | 'support'
    
    // 筛选
    if (state.barnFilter !== 'all') {
        barnDucks = barnDucks.filter(d => {
            if (!d) return false;
            let growth = d.growth !== undefined ? d.growth : (d.age || 0);
            let stage = growth < 40 ? 'young' : (growth <= 80 ? 'prime' : 'old');
            
            if (['young', 'prime', 'old'].includes(state.barnFilter)) {
                return stage === state.barnFilter;
            }
            
            // 按类型筛选（需要从duckType判断）
            const duckTypeCfg = CONF.DUCK_TYPES[d.duckType || 'normal'];
            if (!duckTypeCfg) return true;
            
            // 简单的类型分类（可以根据实际需求扩展）
            if (state.barnFilter === 'money' && d.duckType === 'golden') return true;
            if (state.barnFilter === 'control' && d.duckType === 'cleaner') return true;
            if (state.barnFilter === 'env' && (d.duckType === 'cold_resistant' || d.duckType === 'night')) return true;
            if (state.barnFilter === 'support' && (d.duckType === 'elder' || d.duckType === 'breeder')) return true;
            
            return false;
        });
    }
    
    // 排序
    barnDucks.sort((a, b) => {
        if (!a || !b) return 0;
        
        if (state.barnSort === 'value') {
            // 按价值排序
            const getValue = (d) => {
                let growth = d.growth !== undefined ? d.growth : (d.age || 0);
                const buyPrice = Number(d.buyPrice ?? CONF.DUCK_COST ?? 10);
                const basePrice = buyPrice * (CONF.SELL_BASE_MULT ?? 12);
                // 🟢 使用统一的倍率计算函数
                const { getGrowthPriceMultiplier } = require('./logic.js');
                let multiplier = getGrowthPriceMultiplier(growth);
                return basePrice * multiplier;
            };
            return getValue(b) - getValue(a); // 降序
        } else if (state.barnSort === 'growth') {
            // 按成长阶段排序
            const getGrowth = (d) => d.growth !== undefined ? d.growth : (d.age || 0);
            return getGrowth(b) - getGrowth(a); // 降序
        } else if (state.barnSort === 'type') {
            // 按类型排序
            const typeA = d.duckType || 'normal';
            const typeB = d.duckType || 'normal';
            return typeA.localeCompare(typeB);
        }
        return 0;
    });
    
    // 计算总页数（两列：水面鸭 + 棚内鸭）
    let totalItems = fieldDucks.length + barnDucks.length;
    let totalPages = Math.ceil(totalItems / layout.pageSize);
    if (totalPages === 0) totalPages = 1;
    if (state.barnPage >= totalPages) state.barnPage = totalPages - 1;
    if (state.barnPage < 0) state.barnPage = 0;
    
    // 🟢 [UI重构] 排序/筛选按钮（使用统一UI风格，放在Tab下方）
    const filterY = tabY + tabH + 12;
    const btnW = 70;
    const btnH = 28;
    const btnGap = 8;
    let filterX = popup.px + 20;
    
    // 排序按钮
    const sortOptions = [
        { key: 'value', text: '价值' },
        { key: 'growth', text: '成长' },
        { key: 'type', text: '类型' }
    ];
    sortOptions.forEach((opt, i) => {
        const btnX = filterX + i * (btnW + btnGap);
        drawPrettyButton({
            x: btnX, y: filterY, w: btnW, h: btnH,
            text: opt.text,
            colorType: state.barnSort === opt.key ? 'green' : 'gray',
            r: 8
        });
    });
    
    // 筛选按钮
    const filterY2 = filterY + btnH + 10;
    let filterX2 = popup.px + 20;
    const filterOptions = [
        { key: 'all', text: '全部' },
        { key: 'prime', text: '黄金' },
        { key: 'young', text: '幼鸭' },
        { key: 'old', text: '老鸭' }
    ];
    filterOptions.forEach((opt, i) => {
        const btnX = filterX2 + i * (btnW + btnGap);
        drawPrettyButton({
            x: btnX, y: filterY2, w: btnW, h: btnH,
            text: opt.text,
            colorType: state.barnFilter === opt.key ? 'blue' : 'gray',
            r: 8
        });
    });
    
    // 🟢 [UI重构] 标题行（放在筛选按钮下方）
    const titleY = filterY2 + btnH + 12;
    ctx.font = "bold 16px Arial";
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText("水面出战鸭", popup.px + 20, titleY);
    
    // 🟢 [性能优化] 只处理当前页显示的鸭子，避免遍历所有鸭子
    let itemIndex = 0;
    let startIdx = state.barnPage * layout.pageSize;
    let endIdx = startIdx + layout.pageSize;
    let currentY = titleY + 25; // 从标题下方开始，留出足够间距
    
    // 🟢 [修复] 计算当前页实际显示的水面鸭数量（用于计算分隔线位置）
    let visibleFieldDucks = fieldDucks.slice(startIdx, Math.min(startIdx + layout.pageSize, fieldDucks.length));
    let visibleFieldDuckRows = Math.ceil(visibleFieldDucks.length / 2);
    let fieldDisplayHeight = visibleFieldDuckRows * (layout.itemH + layout.itemGap);
    
    // 🟢 [UI重构] 绘制水面鸭（使用统一UI风格）
    visibleFieldDucks.forEach((duck, idx) => {
        if (!duck) return;
        
        let row = Math.floor(idx / 2);
        let col = idx % 2;
        let itemX = popup.px + 20 + col * (layout.itemW / 2 + 10);
        let itemY = currentY + row * (layout.itemH + layout.itemGap);
        let itemW = layout.itemW / 2 - 10;
        let itemH = layout.itemH;
        
        // 🟢 [UI重构] 统一卡片风格：玻璃渐变 + 轻立体
        ctx.save();
        // 阴影
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.beginPath();
        ctx.roundRect(itemX + 2, itemY + 3, itemW, itemH, 12);
        ctx.fill();
        // 背景渐变
        const cardGrad = ctx.createLinearGradient(itemX, itemY, itemX, itemY + itemH);
        cardGrad.addColorStop(0, 'rgba(232,245,233,0.85)');
        cardGrad.addColorStop(1, 'rgba(200,230,201,0.75)');
        ctx.fillStyle = cardGrad;
        ctx.beginPath();
        ctx.roundRect(itemX, itemY, itemW, itemH, 12);
        ctx.fill();
        // 边框
        ctx.strokeStyle = 'rgba(76,175,80,0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        
        // 鸭子信息
        ctx.font = "bold 13px Arial";
        ctx.textAlign = 'left';
        ctx.fillStyle = '#2E7D32';
        let typeText = duck.type === 'goose' ? '天鹅' : (duck.type === 'male' ? '公鸭' : '母鸭');
        if (duck.duckType) {
            const duckName = duck.duckName || (CONF.DUCK_TYPES[duck.duckType]?.name) || duck.duckType;
            typeText += `(${duckName})`;
        }
        ctx.fillText(typeText, itemX + 8, itemY + 18);
        
        let growth = duck.growth !== undefined ? duck.growth : (duck.age || 0);
        let ageStage = growth < 40 ? '嫩' : (growth <= 80 ? '黄金' : '老');
        ctx.font = "12px Arial";
        ctx.fillStyle = '#555';
        ctx.fillText(`成长: ${growth.toFixed(0)}% (${ageStage})`, itemX + 8, itemY + 35);
        
        const buyPrice = Number(duck.buyPrice ?? CONF.DUCK_COST ?? 10);
        const basePrice = buyPrice * (CONF.SELL_BASE_MULT ?? 12);
        // 🟢 使用统一的倍率计算函数
        const { getGrowthPriceMultiplier } = require('./logic.js');
        let multiplier = getGrowthPriceMultiplier(growth);
        const estimatedPrice = basePrice * multiplier;
        ctx.font = "bold 11px Arial";
        // 🟢 黄金段（50-70%）显示橙色，其他显示灰色
        ctx.fillStyle = (growth >= 50 && growth <= 70) ? '#FF6F00' : '#666';
        ctx.fillText(`¥${estimatedPrice.toFixed(0)}`, itemX + 8, itemY + 50);
        
        // 🟢 [UI重构] 使用drawPrettyButton替代drawCapsuleButton
        let recallBtnX = itemX + itemW - layout.btnW - 8;
        let recallBtnY = itemY + itemH - layout.btnH - 8;
        drawPrettyButton({
            x: recallBtnX, y: recallBtnY, w: layout.btnW, h: layout.btnH,
            text: "收回", colorType: 'orange', r: 8
        });
    });
    
    // 🟢 [修复] 分隔线和标题（如果有棚内鸭）
    // 如果当前页只显示水面鸭，不需要分隔线
    let separatorY = currentY + fieldDisplayHeight + 10;
    let barnStartY = separatorY + 35;
    
    // 计算当前页应该显示的棚内鸭
    let fieldDuckCount = fieldDucks.length;
    let barnStartIdx = Math.max(0, startIdx - fieldDuckCount);
    let barnEndIdx = Math.max(0, endIdx - fieldDuckCount);
    let visibleBarnDucks = [];
    
    if (barnStartIdx < barnDucks.length && barnEndIdx > 0) {
        visibleBarnDucks = barnDucks.slice(barnStartIdx, Math.min(barnEndIdx, barnDucks.length));
    }
    
    // 只在有棚内鸭需要显示时绘制分隔线
    if (visibleBarnDucks.length > 0 || (barnDucks.length > 0 && startIdx < fieldDuckCount && endIdx > fieldDuckCount)) {
        ctx.strokeStyle = '#E0E0E0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(popup.px + 20, separatorY);
        ctx.lineTo(popup.px + popup.w - 20, separatorY);
        ctx.stroke();
        
        // 鸭棚待命鸭标题
        ctx.font = "bold 16px Arial";
        ctx.fillStyle = '#5D4037';
        ctx.fillText("鸭棚待命鸭", popup.px + 20, separatorY + 20);
    }
    
    // 🟢 [UI重构] 绘制棚内鸭（使用统一UI风格）
    visibleBarnDucks.forEach((duck, idx) => {
        if (!duck) return;
        
        let row = Math.floor(idx / 2);
        let col = idx % 2;
        let itemX = popup.px + 20 + col * (layout.itemW / 2 + 10);
        let itemY = barnStartY + row * (layout.itemH + layout.itemGap);
        let itemW = layout.itemW / 2 - 10;
        let itemH = layout.itemH;
        
        // 🟢 [UI重构] 统一卡片风格：玻璃渐变 + 轻立体
        ctx.save();
        // 阴影
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.beginPath();
        ctx.roundRect(itemX + 2, itemY + 3, itemW, itemH, 12);
        ctx.fill();
        // 背景渐变
        const cardGrad = ctx.createLinearGradient(itemX, itemY, itemX, itemY + itemH);
        cardGrad.addColorStop(0, 'rgba(255,243,224,0.85)');
        cardGrad.addColorStop(1, 'rgba(255,224,178,0.75)');
        ctx.fillStyle = cardGrad;
        ctx.beginPath();
        ctx.roundRect(itemX, itemY, itemW, itemH, 12);
        ctx.fill();
        // 边框
        ctx.strokeStyle = 'rgba(255,152,0,0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        
        // 鸭子信息
        ctx.font = "bold 13px Arial";
        ctx.textAlign = 'left';
        ctx.fillStyle = '#E65100';
        let typeText = duck.type === 'goose' ? '天鹅' : (duck.type === 'male' ? '公鸭' : '母鸭');
        if (duck.duckType) {
            const duckName = duck.duckName || (CONF.DUCK_TYPES[duck.duckType]?.name) || duck.duckType;
            typeText += `(${duckName})`;
        }
        ctx.fillText(typeText, itemX + 8, itemY + 18);
        
        // 成长阶段徽章
        let growth = duck.growth !== undefined ? duck.growth : (duck.age || 0);
        let growthStage = growth < 40 ? 'young' : (growth <= 80 ? 'prime' : 'old');
        let stageText = growthStage === 'young' ? '幼' : (growthStage === 'prime' ? '盛' : '老');
        let stageColor = growthStage === 'young' ? '#4CAF50' : (growthStage === 'prime' ? '#FFD700' : '#9E9E9E');
        
        const badgeX = itemX + 8;
        const badgeY = itemY + 30;
        ctx.save();
        ctx.fillStyle = stageColor;
        ctx.beginPath();
        ctx.roundRect(badgeX, badgeY, 36, 18, 9);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = "bold 11px Arial";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(stageText, badgeX + 18, badgeY + 9);
        ctx.restore();
        
        // 成长百分比和身价
        ctx.font = "12px Arial";
        ctx.textAlign = 'left';
        ctx.fillStyle = '#666';
        ctx.fillText(`${growth.toFixed(0)}%`, badgeX + 42, itemY + 41);
        
        const buyPrice = Number(duck.buyPrice ?? CONF.DUCK_COST ?? 10);
        const basePrice = buyPrice * (CONF.SELL_BASE_MULT ?? 12);
        // 🟢 使用统一的倍率计算函数
        const { getGrowthPriceMultiplier } = require('./logic.js');
        let multiplier = getGrowthPriceMultiplier(growth);
        const estimatedPrice = basePrice * multiplier;
        ctx.font = "bold 12px Arial";
        // 🟢 黄金段（50-70%）显示橙色，其他显示灰色
        ctx.fillStyle = (growth >= 50 && growth <= 70) ? '#FF6F00' : '#666';
        ctx.fillText(`¥${estimatedPrice.toFixed(0)}`, itemX + 8, itemY + 55);
        
        // 🟢 [UI重构] 使用drawPrettyButton替代drawCapsuleButton
        let btnY = itemY + itemH - layout.btnH - 8;
        let deployBtnX = itemX + 8;
        let sellBtnX = itemX + itemW - layout.btnW - 8;
        drawPrettyButton({
            x: deployBtnX, y: btnY, w: layout.btnW, h: layout.btnH,
            text: "上场", colorType: 'green', r: 8
        });
        // 🟢 黄金段（50-70%）显示特殊按钮文本
        let sellBtnText = (growth >= 50 && growth <= 70) ? "⭐出售" : "出售";
        drawPrettyButton({
            x: sellBtnX, y: btnY, w: layout.btnW, h: layout.btnH,
            text: sellBtnText, colorType: 'orange', r: 8 // 出售操作使用橙色
        });
    });
    
    // 🟢 [UI重构] 分页按钮（使用统一UI风格）
    if (totalPages > 1) {
        ctx.font = "14px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillText(`${state.barnPage + 1}/${totalPages}`, popup.px + popup.w / 2, popup.py + popup.h - 30);
        
        // 上一页按钮
        if (state.barnPage > 0) {
            drawPrettyButton({
                x: layout.prevButton.x, y: layout.prevButton.y, 
                w: layout.prevButton.w, h: layout.prevButton.h,
                text: "上一页", colorType: 'blue', r: 12
            });
        }
        
        // 下一页按钮
        if (state.barnPage < totalPages - 1) {
            drawPrettyButton({
                x: layout.nextButton.x, y: layout.nextButton.y, 
                w: layout.nextButton.w, h: layout.nextButton.h,
                text: "下一页", colorType: 'blue', r: 12
            });
        }
    }
}

/**
 * 🟢 重新设计买鸭子弹窗
 */
function drawDuckTypeSelectPopup() {
    const layout = getDuckTypeSelectLayout();
    const popup = layout.popup;
    
    // 🟢 使用统一的弹窗样式（drawPopupPanel）
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "🦆 选择鸭子类型");
    
    // 🟢 [批次3] 过滤：从 ducks.json 读取全部 types，仅保留解锁条件满足的鸭
    const allTypes = Object.keys(CONF.DUCK_TYPES || {});
    const availableTypes = allTypes
        .filter(typeId => isDuckUnlocked(typeId, state, CONF.DUCK_TYPES))
        .sort((a, b) => {
            const ua = CONF.DUCK_TYPES[a]?.unlock || {};
            const ub = CONF.DUCK_TYPES[b]?.unlock || {};
            const ta = ua.type || '';
            const tb = ub.type || '';
            if (ta !== tb) return ta.localeCompare(tb);
            const va = Number(ua.value || 0);
            const vb = Number(ub.value || 0);
            if (va !== vb) return va - vb;
            return String(a).localeCompare(String(b));
        });

    // 分页
    if (!Number.isFinite(state.duckTypePage)) state.duckTypePage = 0;
    const perPage = layout.perPage || 6;
    const totalPages = Math.max(1, Math.ceil(availableTypes.length / perPage));
    state.duckTypePage = Math.max(0, Math.min(totalPages - 1, state.duckTypePage));
    const start = state.duckTypePage * perPage;
    const pageTypes = availableTypes.slice(start, start + perPage);
    
    state._duckTypeCards = [];
    const iconSize = Math.min(50, Math.floor(layout.cardW * 0.6));
    const cardPadding = 10;
    
    pageTypes.forEach((type, idx) => {
        const row = Math.floor(idx / layout.cols);
        const col = idx % layout.cols;
        const cardX = popup.px + layout.contentPadding + col * (layout.cardW + layout.cardGap);
        const cardY = layout.startY + row * (layout.cardH + layout.cardGap);
        let typeConfig = CONF.DUCK_TYPES[type];

        ctx.save();
        
        // 🟢 重新设计：使用更精致的卡片样式（渐变背景 + 阴影）
        const cardGradient = ctx.createLinearGradient(cardX, cardY, cardX, cardY + layout.cardH);
        cardGradient.addColorStop(0, 'rgba(255, 255, 255, 0.15)');
        cardGradient.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
        ctx.fillStyle = cardGradient;
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, layout.cardW, layout.cardH, 16);
        ctx.fill();
        
        // 边框（更明显）
        ctx.strokeStyle = 'rgba(33, 150, 243, 0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, layout.cardW, layout.cardH, 16);
        ctx.stroke();
        
        // 图标区域（带背景）
        const iconBgSize = iconSize + 20;
        const iconBgX = cardX + (layout.cardW - iconBgSize) / 2;
        const iconBgY = cardY + cardPadding;
        ctx.fillStyle = 'rgba(33, 150, 243, 0.1)';
        ctx.beginPath();
        ctx.roundRect(iconBgX, iconBgY, iconBgSize, iconBgSize, 12);
        ctx.fill();

        // 图标
        if (typeConfig?.icon) {
            const iconKey = typeConfig.icon;
            const iconImg = IMG[iconKey] || (iconKey.startsWith('images/') ? require('./resources.js').IMG[iconKey.replace('images/', '').replace('.png', '')] : null);
            if (iconImg && iconImg.complete) {
                drawSafe(iconImg, cardX + (layout.cardW - iconSize) / 2, cardY + cardPadding + 10, iconSize, iconSize);
            }
        }

        // 文字区域
        const textYStart = cardY + iconBgSize + cardPadding + 10;
        const duckName = typeConfig?.name || type;

        ctx.font = "bold 16px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.textBaseline = 'top';
        ctx.fillText(duckName, cardX + layout.cardW / 2, textYStart);

        ctx.font = "11px Arial";
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        const multipliers = typeConfig.multipliers || typeConfig;
        const eatSpeed = multipliers.eatSpeedMultiplier ?? typeConfig.eatSpeedMultiplier ?? 1.0;
        const income = multipliers.incomeMultiplier ?? typeConfig.incomeMultiplier ?? 1.0;
        const hunger = multipliers.hungerCostMultiplier ?? typeConfig.hungerCostMultiplier ?? 1.0;
        const desc = `吃速×${eatSpeed} 收益×${income} 维护×${hunger}`;
        ctx.fillText(desc, cardX + layout.cardW / 2, textYStart + 20);

        // 价格（使用更醒目的样式）
        ctx.font = "bold 15px Arial";
        ctx.fillStyle = '#FFD54F';
        const cost = state.duckPrice || CONF.DUCK_COST;
        ctx.fillText(`¥${cost.toFixed(2)}`, cardX + layout.cardW / 2, textYStart + 38);
        
        ctx.restore();

        state._duckTypeCards.push({
            type,
            rect: { x: cardX, y: cardY, w: layout.cardW, h: layout.cardH }
        });
    });

    // 🟢 重新设计分页控件（使用统一按钮样式）
    if (totalPages > 1) {
        const { drawButton } = require('../components/components/Button.js');
        const btnH = 36;
        const btnW = 80;
        const btnY = layout.prevButton.y;
        const btnGap = 20;
        const pageInfoX = popup.px + popup.w / 2;
        
        // 页码信息
        ctx.font = "14px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillText(`${state.duckTypePage + 1}/${totalPages}`, pageInfoX, btnY + btnH / 2 + 2);

        // 上一页按钮
        if (state.duckTypePage > 0) {
            const prevBtnX = pageInfoX - btnW - btnGap;
            drawButton({
                x: prevBtnX,
                y: btnY,
                w: btnW,
                h: btnH,
                text: "◀ 上一页",
                variant: 'secondary',
                state: 'normal',
                fontSize: 13
            });
            
            if (!state._duckTypePageButtons) state._duckTypePageButtons = [];
            state._duckTypePageButtons.push({
                type: 'prev',
                rect: { x: prevBtnX, y: btnY, w: btnW, h: btnH }
            });
        }
        
        // 下一页按钮
        if (state.duckTypePage < totalPages - 1) {
            const nextBtnX = pageInfoX + btnGap;
            drawButton({
                x: nextBtnX,
                y: btnY,
                w: btnW,
                h: btnH,
                text: "下一页 ▶",
                variant: 'secondary',
                state: 'normal',
                fontSize: 13
            });
            
            if (!state._duckTypePageButtons) state._duckTypePageButtons = [];
            state._duckTypePageButtons.push({
                type: 'next',
                rect: { x: nextBtnX, y: btnY, w: btnW, h: btnH }
            });
        }
    }
}

// 🟢 [已删除] 研究系统已移除
// drawResearchPopup() 函数已删除

module.exports = {
    drawUI, drawTutorial, drawShop, drawTrail, drawNotifications,
    drawGameOver, drawLevelUp, drawStart, drawPause, drawSettingsModal, drawRankPopup, drawGuidePopup,
    drawButton, drawRoastPopup, drawComplexButton, drawStoryPopup,
    drawStyleButton, drawCapsuleButton, drawPrettyButton, drawLevelBadge, wrapText,
    drawWarehousePopup, drawLivestockPopup, drawBagPopup, drawDogPopup,
    // 🐕 [新增] 狗狗系统
    drawCutscene, drawDogBowl, drawDogPopupEnhanced,
    // 🟢 [批次7] 鸭棚弹窗
    drawBarnPopup,
    // 🟢 [批次10] 鸭子类型选择弹窗
    drawDuckTypeSelectPopup,
    // ✅ [战术卡牌买鸭系统]
    drawShopTacticsPanel,
    drawShopDucksPanel,
    // 🟢 [已删除] 研究面板已移除
    // 🟢 [批次20] 调试面板
    drawDebugPanel,
    // 🟢 [批次21] 新手引导
    drawTutorialTip,
    // 🟢 [批次23] 图鉴和任务面板
    drawDexPopup,
    drawQuestsPopup,
    // 🟢 [批次24] 榜单弹窗
    // 🟢 [批次D] 补给面板
    drawSupplyPanel,
    drawLeaderboardPopup
};

/**
 * ✅ [战术卡牌买鸭系统] 绘制战术卡面板
 * @returns {boolean} 是否绘制成功
 */
function drawShopTacticsPanel() {
    if (!state.shopUI || !state.shopUI.open || state.shopUI.step !== 'tactics') {
        return false;
    }
    
    const levelConf = state.levelConfig || {};
    const tactics = levelConf.shopTactics || [];
    
    if (tactics.length === 0) {
        return false; // 没有战术卡，回退到旧系统
    }
    
    // 绘制弹窗背景
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    
    const popupW = screenWidth * 0.9;
    const popupH = screenHeight * 0.7;
    const popupX = (screenWidth - popupW) / 2;
    const popupY = (screenHeight - popupH) / 2;
    
    drawPopupPanel(popupX, popupY, popupW, popupH, "选择战术");
    
    // ✅ [统一关闭按钮] drawPopupPanel 已内置灰色关闭按钮，只需记录点击区域
    const closeSize = 34;
    const closeX = popupX + popupW - closeSize - 10;
    const closeY = popupY + 10;
    
    // 初始化点击区域数组
    state._shopHitAreas = [];
    state._shopHitAreas.push({
        type: 'close',
        x: closeX - 12,
        y: closeY - 12,
        w: closeSize + 24,
        h: closeSize + 24
    });
    
    // 绘制战术卡列表
    const cardW = popupW - 40;
    const cardH = 120;
    const cardGap = 15;
    const startY = popupY + 80;
    const maxCards = Math.min(3, tactics.length);
    
    tactics.slice(0, maxCards).forEach((tactic, idx) => {
        const cardY = startY + idx * (cardH + cardGap);
        const cardX = popupX + 20;
        const isSelected = state.shopUI.selectedTacticId === tactic.id;
        
        // 卡片背景
        ctx.fillStyle = isSelected ? '#E3F2FD' : '#FFF';
        ctx.strokeStyle = isSelected ? '#2196F3' : '#E0E0E0';
        ctx.lineWidth = isSelected ? 3 : 2;
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, 12);
        ctx.fill();
        ctx.stroke();
        
        // 标题
        ctx.font = "bold 20px Arial";
        ctx.textAlign = 'left';
        ctx.fillStyle = '#333';
        ctx.fillText(tactic.title, cardX + 15, cardY + 30);
        
        // 描述
        ctx.font = "14px Arial";
        ctx.fillStyle = '#666';
        ctx.fillText(tactic.desc, cardX + 15, cardY + 55);
        
        // 标签
        if (tactic.tags && tactic.tags.length > 0) {
            let tagX = cardX + 15;
            const tagY = cardY + 80;
            tactic.tags.forEach(tag => {
                ctx.fillStyle = '#2196F3';
                ctx.beginPath();
                ctx.roundRect(tagX, tagY, tag.length * 12 + 10, 20, 10);
                ctx.fill();
                ctx.fillStyle = '#FFF';
                ctx.font = "11px Arial";
                ctx.textAlign = 'left';
                ctx.fillText(tag, tagX + 5, tagY + 14);
                tagX += tag.length * 12 + 20;
            });
        }
        
        // ✅ [战术成就系统] 显示"已掌握"标记
        if (state.tacticAchievement?.unlocked?.[tactic.id]) {
            ctx.font = "12px Arial";
            ctx.textAlign = 'right';
            ctx.fillStyle = '#FFD700';
            ctx.fillText('已掌握', cardX + cardW - 15, cardY + 30);
        }
        
        // 记录点击区域
        state._shopHitAreas.push({
            type: 'tactic',
            id: tactic.id,
            x: cardX,
            y: cardY,
            w: cardW,
            h: cardH
        });
    });
    
    return true;
}

/**
 * ✅ [战术卡牌买鸭系统] 绘制鸭子选择面板
 * @returns {boolean} 是否绘制成功
 */
function drawShopDucksPanel() {
    if (!state.shopUI || !state.shopUI.open || state.shopUI.step !== 'ducks') {
        return false;
    }
    
    const levelConf = state.levelConfig || {};
    const tactics = levelConf.shopTactics || [];
    let selectedTactic = tactics.find(t => t.id === state.shopUI.selectedTacticId);
    
    // ✅ [保底方案] 如果没有战术卡配置（前3关），使用关卡配置的 unlockDucks
    if (!selectedTactic) {
        // 🛑 [修复] 使用关卡配置的 unlockDucks，而不是 state.unlockedDuckTypes
        // 因为 state.unlockedDuckTypes 可能在不同环境下不一致（模拟器vs真机）
        const levelUnlockDucks = levelConf.unlockDucks || state.levelUnlockDucks || ['normal'];
        selectedTactic = {
            id: 'default',
            title: '基础选择',
            desc: '选择你的第一只鸭子',
            ducks: levelUnlockDucks.slice(0, 6) // 最多显示6只
        };
    }
    
    // ✅ [安全检查] 在绘制背景之前检查，避免浪费渲染
    if (!selectedTactic || !selectedTactic.ducks || !Array.isArray(selectedTactic.ducks) || selectedTactic.ducks.length === 0) {
        console.warn('drawShopDucksPanel: selectedTactic.ducks is invalid', selectedTactic);
        return false;
    }
    
    // 绘制弹窗背景
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    
    const popupW = screenWidth * 0.9;
    const popupH = screenHeight * 0.7;
    const popupX = (screenWidth - popupW) / 2;
    const popupY = (screenHeight - popupH) / 2;
    
    drawPopupPanel(popupX, popupY, popupW, popupH, `选择鸭子${selectedTactic.id !== 'default' ? ' - ' + selectedTactic.title : ''}`);
    
    // ✅ [统一关闭按钮] drawPopupPanel 已内置灰色关闭按钮，只需记录点击区域
    const closeSize = 34;
    const closeX = popupX + popupW - closeSize - 10;
    const closeY = popupY + 10;
    
    // 初始化点击区域数组
    state._shopHitAreas = [];
    state._shopHitAreas.push({
        type: 'close',
        x: closeX - 12,
        y: closeY - 12,
        w: closeSize + 24,
        h: closeSize + 24
    });
    
    // 返回按钮（只有有战术卡配置时才显示）
    if (selectedTactic.id !== 'default' && tactics.length > 0) {
        const backBtnW = 80;
        const backBtnH = 35;
        const backBtnX = popupX + 20;
        const backBtnY = popupY + 10;
        drawPrettyButton({
            x: backBtnX, y: backBtnY, w: backBtnW, h: backBtnH,
            text: "← 返回",
            colorType: 'gray',
            r: backBtnH / 2
        });
        state._shopHitAreas.push({
            type: 'back',
            x: backBtnX,
            y: backBtnY,
            w: backBtnW,
            h: backBtnH
        });
    }
    
    // 绘制鸭子列表
    const { getDuckPrice } = require('./logic.js');
    const duckList = selectedTactic.ducks;
    
    // ✅ [安全检查] 确保 duckList 是数组
    if (!Array.isArray(duckList) || duckList.length === 0) {
        console.warn('drawShopDucksPanel: duckList is not an array or is empty', duckList);
        return false;
    }
    
    const itemW = (popupW - 60) / 2;
    const itemH = 200; // ✅ 增加卡片高度以容纳图标、名称、描述、价格、按钮
    const itemGap = 15;
    const startX = popupX + 20;
    const startY = popupY + 80;
    
    // 🟢 [分页系统] 计算可显示的行数和分页
    const headerHeight = 80; // 标题区域高度
    const footerHeight = 50;  // 底部留白（用于分页按钮）
    const usableHeight = popupH - headerHeight - footerHeight;
    const rowHeight = itemH + itemGap;
    const rowsPerPage = Math.max(1, Math.floor(usableHeight / rowHeight));
    const itemsPerPage = rowsPerPage * 2; // 每行2个
    
    // 初始化分页状态
    const pageKey = `shopDucksPage_${selectedTactic.id}`;
    if (!state[pageKey]) state[pageKey] = 0;
    
    const totalPages = Math.max(1, Math.ceil(duckList.length / itemsPerPage));
    const currentPage = Math.max(0, Math.min(totalPages - 1, state[pageKey]));
    state[pageKey] = currentPage;
    
    const startIdx = currentPage * itemsPerPage;
    const endIdx = Math.min(duckList.length, startIdx + itemsPerPage);
    const pageDuckList = duckList.slice(startIdx, endIdx);
    
    // 🟢 [分页按钮优化] 绘制美观的分页控制按钮（如果有多页）
    if (totalPages > 1) {
        const btnH = 36;
        const btnW = 80;
        const btnY = popupY + popupH - footerHeight + 8;
        const btnGap = 20;
        const pageInfoX = popupX + popupW / 2;
        
        // 上一页按钮
        const prevBtnX = pageInfoX - btnW - btnGap - 50;
        const canPrev = currentPage > 0;
        
        // 🟢 [美化] 使用更精致的按钮样式
        ctx.save();
        if (canPrev) {
            // 阴影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
            ctx.beginPath();
            ctx.roundRect(prevBtnX + 2, btnY + 3, btnW, btnH, btnH / 2);
            ctx.fill();
            
            // 渐变背景
            const prevGrad = ctx.createLinearGradient(prevBtnX, btnY, prevBtnX, btnY + btnH);
            prevGrad.addColorStop(0, '#64B5F6');
            prevGrad.addColorStop(0.5, '#2196F3');
            prevGrad.addColorStop(1, '#1976D2');
            ctx.fillStyle = prevGrad;
            ctx.beginPath();
            ctx.roundRect(prevBtnX, btnY, btnW, btnH, btnH / 2);
            ctx.fill();
            
            // 高光
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.beginPath();
            ctx.roundRect(prevBtnX, btnY, btnW, btnH / 2, btnH / 2);
            ctx.fill();
            
            // 边框
            ctx.strokeStyle = '#1565C0';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            
            // 文字
            ctx.fillStyle = '#FFFFFF';
            ctx.font = "bold 13px Arial";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('◀ 上一页', prevBtnX + btnW / 2, btnY + btnH / 2);
        } else {
            // 禁用状态
            ctx.fillStyle = 'rgba(189, 189, 189, 0.5)';
            ctx.beginPath();
            ctx.roundRect(prevBtnX, btnY, btnW, btnH, btnH / 2);
            ctx.fill();
            ctx.fillStyle = '#9E9E9E';
            ctx.font = "13px Arial";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('◀ 上一页', prevBtnX + btnW / 2, btnY + btnH / 2);
        }
        ctx.restore();
        
        if (canPrev) {
            state._shopHitAreas.push({
                type: 'prevPage',
                pageKey: pageKey,
                x: prevBtnX,
                y: btnY,
                w: btnW,
                h: btnH
            });
        }
        
        // 🟢 [美化] 页码信息 - 使用更精致的样式
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.font = "bold 14px Arial";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        // 背景圆角矩形
        const pageInfoW = 50;
        const pageInfoH = 28;
        ctx.beginPath();
        ctx.roundRect(pageInfoX - pageInfoW/2, btnY + (btnH - pageInfoH)/2, pageInfoW, pageInfoH, 14);
        ctx.fill();
        // 边框
        ctx.strokeStyle = 'rgba(33, 150, 243, 0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // 文字
        ctx.fillStyle = '#2196F3';
        ctx.fillText(`${currentPage + 1}/${totalPages}`, pageInfoX, btnY + btnH / 2);
        ctx.restore();
        
        // 下一页按钮
        const nextBtnX = pageInfoX + 50;
        const canNext = currentPage < totalPages - 1;
        
        ctx.save();
        if (canNext) {
            // 阴影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
            ctx.beginPath();
            ctx.roundRect(nextBtnX + 2, btnY + 3, btnW, btnH, btnH / 2);
            ctx.fill();
            
            // 渐变背景
            const nextGrad = ctx.createLinearGradient(nextBtnX, btnY, nextBtnX, btnY + btnH);
            nextGrad.addColorStop(0, '#64B5F6');
            nextGrad.addColorStop(0.5, '#2196F3');
            nextGrad.addColorStop(1, '#1976D2');
            ctx.fillStyle = nextGrad;
            ctx.beginPath();
            ctx.roundRect(nextBtnX, btnY, btnW, btnH, btnH / 2);
            ctx.fill();
            
            // 高光
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.beginPath();
            ctx.roundRect(nextBtnX, btnY, btnW, btnH / 2, btnH / 2);
            ctx.fill();
            
            // 边框
            ctx.strokeStyle = '#1565C0';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            
            // 文字
            ctx.fillStyle = '#FFFFFF';
            ctx.font = "bold 13px Arial";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('下一页 ▶', nextBtnX + btnW / 2, btnY + btnH / 2);
        } else {
            // 禁用状态
            ctx.fillStyle = 'rgba(189, 189, 189, 0.5)';
            ctx.beginPath();
            ctx.roundRect(nextBtnX, btnY, btnW, btnH, btnH / 2);
            ctx.fill();
            ctx.fillStyle = '#9E9E9E';
            ctx.font = "13px Arial";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('下一页 ▶', nextBtnX + btnW / 2, btnY + btnH / 2);
        }
        ctx.restore();
        
        if (canNext) {
            state._shopHitAreas.push({
                type: 'nextPage',
                pageKey: pageKey,
                x: nextBtnX,
                y: btnY,
                w: btnW,
                h: btnH
            });
        }
    }
    
    // 只绘制当前页的鸭子
    pageDuckList.forEach((duckId, pageIdx) => {
        const globalIdx = startIdx + pageIdx;
        const col = pageIdx % 2;
        const row = Math.floor(pageIdx / 2);
        const itemX = startX + col * (itemW + itemGap);
        const itemY = startY + row * (itemH + itemGap);
        
        const duckConfig = CONF.DUCK_TYPES[duckId];
        if (!duckConfig) return;
        
        const duckName = duckConfig.name || duckId;
        const price = getDuckPrice(duckId, duckConfig);
        const canBuy = state.money >= price;
        
        // 卡片背景
        ctx.fillStyle = canBuy ? '#FFF' : '#F5F5F5';
        ctx.strokeStyle = canBuy ? '#4CAF50' : '#E0E0E0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(itemX, itemY, itemW, itemH, 12);
        ctx.fill();
        ctx.stroke();
        
        // ✅ [布局优化] 鸭子图标（缩小尺寸，避免与文字重叠）
        const iconSize = 45;  // 稍微缩小图标，给名字留更多空间
        const iconX = itemX + itemW / 2 - iconSize / 2;
        const iconY = itemY + 12;  // 稍微下移，增加顶部间距
        // ✅ [安全检查] 确保 IMG.duckSprites 存在且 duckId 有效
        const duckSprite = (IMG && IMG.duckSprites && typeof IMG.duckSprites === 'object' && duckId) 
            ? IMG.duckSprites[duckId] 
            : null;
        if (duckSprite && duckSprite.complete && duckSprite.width > 0 && duckSprite.height > 0) {
            drawSafe(duckSprite, iconX, iconY, iconSize, iconSize);
        } else {
            // 🛑 [修复图片加载] 如果 sprite 不存在或加载失败，使用默认普通鸭图片
            const fallbackSprite = IMG.duckSprites && IMG.duckSprites['normal'] 
                ? IMG.duckSprites['normal'] 
                : (IMG.duck || null);
            if (fallbackSprite && fallbackSprite.complete && fallbackSprite.width > 0 && fallbackSprite.height > 0) {
                drawSafe(fallbackSprite, iconX, iconY, iconSize, iconSize);
            } else {
                // 如果连默认图片都没有，绘制占位符
                ctx.fillStyle = canBuy ? '#E0E0E0' : '#BDBDBD';
                ctx.beginPath();
                ctx.roundRect(iconX, iconY, iconSize, iconSize, 8);
                ctx.fill();
                ctx.strokeStyle = canBuy ? '#999' : '#666';
                ctx.lineWidth = 2;
                ctx.stroke();
                // 绘制问号
                ctx.fillStyle = canBuy ? '#999' : '#666';
                ctx.font = 'bold 20px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('?', iconX + iconSize / 2, iconY + iconSize / 2);
            }
        }
        
        // ✅ [布局优化] 鸭子名称（图标下方，增加间距避免重叠）
        ctx.font = "bold 16px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = canBuy ? '#333' : '#999';
        const nameY = iconY + iconSize + 16;  // 从8增加到16，增加图标和名字之间的间距
        ctx.fillText(duckName, itemX + itemW / 2, nameY);
        
        // ✅ [优化] 生成清晰的能力描述
        const { DUCK_UNLOCK_TIPS } = require('./logic.js');
        const multipliers = duckConfig.multipliers || {};
        const skills = duckConfig.skills || [];
        
        // 优先使用 DUCK_UNLOCK_TIPS 中的清晰描述（添加安全检查）
        let abilityDesc = (DUCK_UNLOCK_TIPS && DUCK_UNLOCK_TIPS[duckId]) ? DUCK_UNLOCK_TIPS[duckId] : null;
        
        // 如果没有，根据 multipliers 生成描述
        if (!abilityDesc) {
            const eatSpeed = multipliers.eatSpeedMultiplier || 1.0;
            const income = multipliers.incomeMultiplier || 1.0;
            const hunger = multipliers.hungerCostMultiplier || 1.0;
            
            const parts = [];
            if (eatSpeed > 1.5) parts.push('吃浮萍快');
            else if (eatSpeed < 0.8) parts.push('吃浮萍慢');
            
            if (income > 1.5) parts.push('收益高');
            else if (income < 0.9) parts.push('收益低');
            
            if (hunger < 0.8) parts.push('省饲料');
            else if (hunger > 1.2) parts.push('耗饲料');
            
            if (parts.length > 0) {
                abilityDesc = parts.join(' · ');
            } else if (skills.length > 0) {
                abilityDesc = skills[0] || '均衡型';
            } else {
                abilityDesc = '均衡型';
            }
        }
        
        // ✅ [布局优化] 能力描述（名称下方，支持中文换行和行数限制）
        ctx.font = "12px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = '#666';
        const descY = nameY + 20; // 名称下方留出间距（从22减少到20，因为nameY已经增加了间距）
        const maxWidth = itemW - 20;
        const maxLines = 2; // 最多显示2行
        const lineHeight = 16;
        
        // ✅ [优化] 智能换行：支持中文（按字符）和英文（按单词）
        const lines = [];
        let currentLine = '';
        
        // 将文本按字符分割（支持中文）
        const chars = abilityDesc.split('');
        for (let i = 0; i < chars.length; i++) {
            const char = chars[i];
            const testLine = currentLine + char;
            const metrics = ctx.measureText(testLine);
            
            if (metrics.width > maxWidth && currentLine.length > 0) {
                // 当前行已满，开始新行
                lines.push(currentLine);
                currentLine = char;
                
                // 如果已达到最大行数，截断并添加省略号
                if (lines.length >= maxLines) {
                    // 检查当前行是否还能放下省略号
                    const ellipsis = '...';
                    const ellipsisWidth = ctx.measureText(ellipsis).width;
                    let truncated = currentLine;
                    while (ctx.measureText(truncated + ellipsis).width > maxWidth && truncated.length > 0) {
                        truncated = truncated.slice(0, -1);
                    }
                    lines.push(truncated + ellipsis);
                    break;
                }
            } else {
                currentLine = testLine;
            }
        }
        
        // 添加最后一行（如果还有剩余且未超过最大行数）
        if (currentLine && lines.length < maxLines) {
            // 检查最后一行是否太长
            const metrics = ctx.measureText(currentLine);
            if (metrics.width > maxWidth) {
                // 截断最后一行
                const ellipsis = '...';
                let truncated = currentLine;
                while (ctx.measureText(truncated + ellipsis).width > maxWidth && truncated.length > 0) {
                    truncated = truncated.slice(0, -1);
                }
                lines.push(truncated + ellipsis);
            } else {
                lines.push(currentLine);
            }
        }
        
        // 绘制所有行
        let currentY = descY;
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], itemX + itemW / 2, currentY);
            currentY += lineHeight;
        }
        
        // ✅ [布局优化] 价格（描述下方，确保可见）
        const priceY = currentY + 12; // 描述结束后留出间距（减少间距以节省空间）
        ctx.font = "bold 14px Arial";
        ctx.fillStyle = canBuy ? '#4CAF50' : '#F44336';
        ctx.fillText(`¥${price.toFixed(0)}`, itemX + itemW / 2, priceY);
        
        // ✅ [布局优化] 购买按钮（底部固定位置）
        const btnW = itemW - 20;
        const btnH = 28;
        const btnX = itemX + 10;
        const btnY = itemY + itemH - btnH - 8; // 底部留出 8px 间距
        
        // ✅ [购买成功提示] 检查是否刚刚成功购买这只鸭子
        const currentFrame = state.frameCount || 0;
        const lastBuySuccess = state._lastBuySuccess;
        const isJustBought = lastBuySuccess && 
                            lastBuySuccess.duckId === duckId && 
                            (currentFrame - lastBuySuccess.timestamp) < 120; // 2秒内（120帧）
        
        if (isJustBought) {
            // 🟢 [购买成功提示优化] 显示在卡片上方，避免被遮挡
            const timeSinceBuy = currentFrame - lastBuySuccess.timestamp;
            const buyCount = lastBuySuccess.count || 1;
            
            // 动画效果：缩放和淡入淡出
            const animProgress = Math.min(timeSinceBuy / 30, 1);  // 前30帧动画
            const scale = 0.8 + 0.2 * Math.sin(animProgress * Math.PI);  // 0.8-1.0 缩放
            const alpha = timeSinceBuy < 30 ? 1.0 : Math.max(0.3, 1.0 - (timeSinceBuy - 30) / 90);  // 淡出
            
            // 显示在卡片图标上方，避免被按钮遮挡
            const tipY = itemY + 15; // 在图标上方显示
            const tipX = itemX + itemW / 2;
            
            ctx.save();
            
            // 应用透明度和变换
            ctx.globalAlpha = alpha;
            ctx.translate(tipX, tipY);
            ctx.scale(scale, scale);
            
            // 绘制背景（带圆角和阴影，更美观）
            const bgW = 90;
            const bgH = 24;
            const bgR = 12;
            
            // 阴影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            ctx.beginPath();
            ctx.roundRect(-bgW/2 + 1, -bgH/2 + 2, bgW, bgH, bgR);
            ctx.fill();
            
            // 背景渐变
            const bgGrad = ctx.createLinearGradient(-bgW/2, -bgH/2, -bgW/2, bgH/2);
            bgGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
            bgGrad.addColorStop(1, 'rgba(240, 255, 240, 0.95)');
            ctx.fillStyle = bgGrad;
            ctx.beginPath();
            ctx.roundRect(-bgW/2, -bgH/2, bgW, bgH, bgR);
            ctx.fill();
            
            // 边框
            ctx.strokeStyle = '#4CAF50';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // 绘制文字
            ctx.fillStyle = '#4CAF50';
            ctx.font = "bold 14px Arial";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            
            // 显示购买计数（如果连续购买）
            const successText = buyCount > 1 ? `✓ 购买成功 x${buyCount}` : '✓ 购买成功';
            ctx.fillText(successText, 0, 0);
            
            // 添加闪烁效果（前几帧）
            if (timeSinceBuy < 10) {
                ctx.strokeStyle = '#4CAF50';
                ctx.lineWidth = 2;
                ctx.strokeText(successText, 0, 0);
            }
            
            ctx.restore();
        }
        
        drawPrettyButton({
            x: btnX, y: btnY, w: btnW, h: btnH,
            text: canBuy ? '购买' : '资金不足',
            colorType: canBuy ? 'green' : 'gray',
            r: btnH / 2,
            disabled: !canBuy
        });
        
        // 记录点击区域
        if (canBuy) {
            state._shopHitAreas.push({
                type: 'buy',
                duckId: duckId,
                x: btnX,
                y: btnY,
                w: btnW,
                h: btnH
            });
        }
    });
    
    return true;
}

/**
 * 🟢 [批次21] 绘制新手引导提示
 */
function drawTutorialTip() {
    if (!state.tutorial || !state.tutorial.enabled || state.tutorial.completed) {
        return;
    }
    
    const step = state.tutorial.step || 0;
    
    // 半透明遮罩
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    
    // 根据步骤显示不同的提示
    let tipText = '';
    let targetRect = null;
    let arrowDir = 'bottom';  // top/bottom/left/right
    
    if (step === 0) {
        // Step 0: 提示买鸭
        tipText = '🦆 点击补给按钮，购买你的第一只鸭子！';
        const right = getRightIconLayout();
        targetRect = right.supply;
        arrowDir = 'left';
    } else if (step === 1) {
        // Step 1: 提示打开鸭棚，把鸭上场
        tipText = '📦 打开鸭棚，点击【上场】按钮让鸭子出战！';
        if (!state.showBarn) {
            const bottom = getBottomControlsLayout();
            targetRect = bottom.buyBtn;
            arrowDir = 'top';
        } else {
            // 如果鸭棚已打开，高亮上场按钮
            const layout = getBarnPopupLayout();
            // 找到第一个可上场的鸭子的按钮位置
            const barnDucks = state.ducks.filter(d => d && !d.onField);
            if (barnDucks.length > 0) {
                // 简化：高亮第一个鸭子的上场按钮区域
                targetRect = {
                    x: layout.popup.px + 20,
                    y: layout.popup.py + 200,
                    w: 100,
                    h: 35
                };
                arrowDir = 'right';
            }
        }
    } else if (step === 2) {
        // Step 2: 提示卖掉一只黄金鸭
        tipText = '💰 当鸭子成长到40-80%时是黄金阶段，最值钱！\n收回并卖掉一只黄金鸭吧！';
        if (!state.showBarn) {
            const bottom = getBottomControlsLayout();
            targetRect = bottom.buyBtn;
            arrowDir = 'top';
        } else {
            // 高亮出售按钮
            const layout = getBarnPopupLayout();
            targetRect = {
                x: layout.popup.px + layout.popup.w - 120,
                y: layout.popup.py + 200,
                w: 100,
                h: 35
            };
            arrowDir = 'right';
        }
    }
    
    // 绘制提示框
    if (tipText) {
        const tipW = 300;
        const tipH = 120;
        let tipX = screenWidth / 2 - tipW / 2;
        let tipY = screenHeight / 2 - tipH / 2;
        
        // 如果有目标区域，调整提示框位置
        if (targetRect) {
            if (arrowDir === 'top') {
                tipY = targetRect.y - tipH - 30;
            } else if (arrowDir === 'bottom') {
                tipY = targetRect.y + targetRect.h + 30;
            } else if (arrowDir === 'left') {
                tipX = targetRect.x - tipW - 30;
            } else if (arrowDir === 'right') {
                tipX = targetRect.x + targetRect.w + 30;
            }
        }
        
        // 确保提示框在屏幕内
        tipX = Math.max(10, Math.min(tipX, screenWidth - tipW - 10));
        tipY = Math.max(10, Math.min(tipY, screenHeight - tipH - 10));
        
        // 绘制提示框背景
        ctx.fillStyle = '#FFF';
        ctx.beginPath();
        ctx.roundRect(tipX, tipY, tipW, tipH, 15);
        ctx.fill();
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // 绘制文字
        ctx.font = "bold 16px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = '#333';
        const lines = tipText.split('\n');
        lines.forEach((line, idx) => {
            ctx.fillText(line, tipX + tipW / 2, tipY + 30 + idx * 25);
        });
        
        // 绘制箭头（简单三角形）
        if (targetRect) {
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            let arrowX = tipX + tipW / 2;
            let arrowY = tipY + tipH;
            
            if (arrowDir === 'top') {
                arrowY = tipY;
                ctx.moveTo(arrowX, arrowY);
                ctx.lineTo(arrowX - 10, arrowY + 15);
                ctx.lineTo(arrowX + 10, arrowY + 15);
            } else if (arrowDir === 'bottom') {
                ctx.moveTo(arrowX, arrowY);
                ctx.lineTo(arrowX - 10, arrowY - 15);
                ctx.lineTo(arrowX + 10, arrowY - 15);
            } else if (arrowDir === 'left') {
                arrowX = tipX;
                arrowY = tipY + tipH / 2;
                ctx.moveTo(arrowX, arrowY);
                ctx.lineTo(arrowX + 15, arrowY - 10);
                ctx.lineTo(arrowX + 15, arrowY + 10);
            } else if (arrowDir === 'right') {
                arrowX = tipX + tipW;
                arrowY = tipY + tipH / 2;
                ctx.moveTo(arrowX, arrowY);
                ctx.lineTo(arrowX - 15, arrowY - 10);
                ctx.lineTo(arrowX - 15, arrowY + 10);
            }
            ctx.closePath();
            ctx.fill();
            
            // 高亮目标区域（闪烁效果）
            const flash = Math.sin(Date.now() / 200) * 0.3 + 0.7;
            ctx.strokeStyle = `rgba(255, 215, 0, ${flash})`;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.roundRect(targetRect.x - 2, targetRect.y - 2, targetRect.w + 4, targetRect.h + 4, 8);
            ctx.stroke();
        }
        
        // 跳过按钮
        const skipBtn = { x: tipX + tipW - 80, y: tipY + tipH - 30, w: 70, h: 25 };
        ctx.fillStyle = '#E0E0E0';
        ctx.beginPath();
        ctx.roundRect(skipBtn.x, skipBtn.y, skipBtn.w, skipBtn.h, 5);
        ctx.fill();
        ctx.font = "12px Arial";
        ctx.textAlign = 'center';
        ctx.fillStyle = '#666';
        ctx.fillText('跳过', skipBtn.x + skipBtn.w / 2, skipBtn.y + skipBtn.h / 2 + 4);
    }
}

/**
 * 🟢 [批次23] 绘制图鉴面板
 */
function drawDexPopup() {
    const popup = getPopupLayout('dex');
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "📖 鸭子图鉴");
    
    if (!state.dex) state.dex = { discoveredTypes: ['normal'] };
    
    const { CONF } = require('./config.js');
    const allTypes = Object.keys(CONF.DUCK_TYPES || {});
    
    let y = popup.py + 60;
    allTypes.forEach((type, idx) => {
        const isDiscovered = state.dex.discoveredTypes.includes(type);
        const typeConfig = CONF.DUCK_TYPES[type];
        
        // 🟢 [鸭子配置系统] 使用配置中的名称和图标
        const duckName = typeConfig?.name || type;
        const duckIcon = typeConfig?.icon;
        
        // 背景
        ctx.fillStyle = isDiscovered ? '#E8F5E9' : '#E0E0E0';
        ctx.beginPath();
        ctx.roundRect(popup.px + 20, y, popup.w - 40, 60, 8);
        ctx.fill();
        ctx.strokeStyle = isDiscovered ? '#4CAF50' : '#999';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 图标（如果已发现且有配置）
        if (isDiscovered && duckIcon) {
            try {
                const iconImg = IMG[duckIcon] || (duckIcon.startsWith('images/') ? require('./resources.js').IMG[duckIcon.replace('images/', '').replace('.png', '')] : null);
                if (iconImg && iconImg.complete) {
                    drawSafe(iconImg, popup.px + 30, y + 10, 40, 40);
                }
            } catch(e) {
                // 图标加载失败，忽略
            }
        }
        
        // 名称
        ctx.font = isDiscovered ? "bold 16px Arial" : "16px Arial";
        ctx.textAlign = 'left';
        ctx.fillStyle = isDiscovered ? '#333' : '#999';
        const name = isDiscovered ? duckName : '？？？';
        ctx.fillText(name, popup.px + (duckIcon ? 80 : 30), y + 20);
        
        // 属性（仅已发现）
        if (isDiscovered && typeConfig) {
            ctx.font = "12px Arial";
            ctx.fillStyle = '#666';
            const multipliers = typeConfig.multipliers || typeConfig;
            const eatSpeed = multipliers.eatSpeedMultiplier ?? typeConfig.eatSpeedMultiplier ?? 1.0;
            const income = multipliers.incomeMultiplier ?? typeConfig.incomeMultiplier ?? 1.0;
            const hunger = multipliers.hungerCostMultiplier ?? typeConfig.hungerCostMultiplier ?? 1.0;
            const attrs = `吃速×${eatSpeed} 收益×${income} 维护×${hunger}`;
            ctx.fillText(attrs, popup.px + (duckIcon ? 80 : 30), y + 40);
        }
        
        y += 70;
    });
    
    // 关闭按钮
    const closeBtn = { x: popup.px + popup.w - 45, y: popup.py + 12, w: 30, h: 30 };
    drawPrettyButton({ x: closeBtn.x, y: closeBtn.y, w: closeBtn.w, h: closeBtn.h, text: "×", colorType: 'blue', r: 15 }); // 关闭按钮使用蓝色
}

/**
 * 🟢 [批次23] 绘制任务面板
 */
/**
 * 🟢 重新设计每日任务弹窗
 */
function drawQuestsPopup() {
    const popup = getPopupLayout('quests');
    
    // 🟢 使用统一的弹窗样式（drawPopupPanel）
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "📋 每日任务");
    
    if (!state.quests) {
        state.quests = {
            dailySeed: null,
            daily: [],
            progress: {},
            claimed: {}
        };
    }
    
    // 🟢 [批次23] 生成每日任务（如果种子变化）
    const { getDailySeed, generateDailyQuests } = require('./logic.js');
    const todaySeed = getDailySeed();
    if (state.quests.dailySeed !== todaySeed) {
        state.quests.dailySeed = todaySeed;
        state.quests.daily = generateDailyQuests(todaySeed);
        state.quests.progress = {};
        state.quests.claimed = {};
    }
    
    // 🟢 重新设计：使用更精致的任务卡片样式
    const contentStartY = popup.py + 80;
    const itemHeight = 90;
    const itemGap = 12;
    const paddingX = 20;
    const paddingY = 10;
    
    state._questButtons = [];
    
    state.quests.daily.forEach((quest, idx) => {
        const progress = state.quests.progress[quest.id] || 0;
        const completed = progress >= quest.target;
        const claimed = state.quests.claimed[quest.id] || false;
        const progressPercent = Math.min(100, (progress / quest.target) * 100);
        
        const itemY = contentStartY + idx * (itemHeight + itemGap);
        const itemW = popup.w - paddingX * 2;
        
        ctx.save();
        
        // 🟢 任务卡片背景（渐变）
        const cardGradient = ctx.createLinearGradient(popup.px + paddingX, itemY, popup.px + paddingX, itemY + itemHeight);
        if (completed) {
            cardGradient.addColorStop(0, 'rgba(76, 175, 80, 0.15)');
            cardGradient.addColorStop(1, 'rgba(76, 175, 80, 0.08)');
        } else {
            cardGradient.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
            cardGradient.addColorStop(1, 'rgba(255, 255, 255, 0.06)');
        }
        ctx.fillStyle = cardGradient;
        ctx.beginPath();
        ctx.roundRect(popup.px + paddingX, itemY, itemW, itemHeight, 16);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = completed ? 'rgba(76, 175, 80, 0.4)' : 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(popup.px + paddingX, itemY, itemW, itemHeight, 16);
        ctx.stroke();
        
        // 任务描述
        ctx.font = "bold 16px Arial";
        ctx.textAlign = 'left';
        ctx.fillStyle = completed ? '#4CAF50' : '#FFFFFF';
        ctx.textBaseline = 'top';
        ctx.fillText(quest.desc, popup.px + paddingX + 15, itemY + 15);
        
        // 进度条背景
        const progressBarX = popup.px + paddingX + 15;
        const progressBarY = itemY + 45;
        const progressBarW = itemW - 30 - (claimed ? 0 : 90);
        const progressBarH = 8;
        const progressBarRadius = 4;
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.beginPath();
        ctx.roundRect(progressBarX, progressBarY, progressBarW, progressBarH, progressBarRadius);
        ctx.fill();
        
        // 进度条填充
        const progressGradient = ctx.createLinearGradient(progressBarX, progressBarY, progressBarX, progressBarY + progressBarH);
        if (completed) {
            progressGradient.addColorStop(0, '#66BB6A');
            progressGradient.addColorStop(1, '#4CAF50');
        } else {
            progressGradient.addColorStop(0, '#FFD54F');
            progressGradient.addColorStop(1, '#FFB300');
        }
        ctx.fillStyle = progressGradient;
        ctx.beginPath();
        ctx.roundRect(progressBarX, progressBarY, progressBarW * (progressPercent / 100), progressBarH, progressBarRadius);
        ctx.fill();
        
        // 进度文字
        ctx.font = "12px Arial";
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fillText(`${progress}/${quest.target}`, progressBarX, progressBarY + progressBarH + 5);
        
        // 奖励和领取按钮
        if (completed && !claimed) {
            const claimBtn = { 
                x: popup.px + popup.w - paddingX - 80, 
                y: itemY + (itemHeight - 36) / 2, 
                w: 70, 
                h: 36 
            };
            
            // 🟢 使用统一的按钮样式
            const { drawButton } = require('../components/components/Button.js');
            drawButton({
                x: claimBtn.x,
                y: claimBtn.y,
                w: claimBtn.w,
                h: claimBtn.h,
                text: "领取",
                variant: 'primary',
                state: 'normal',
                fontSize: 14
            });
            
            state._questButtons.push({
                questId: quest.id,
                rect: claimBtn
            });
        } else if (claimed) {
            ctx.font = "12px Arial";
            ctx.textAlign = 'right';
            ctx.fillStyle = '#4CAF50';
            ctx.fillText("✅ 已领取", popup.px + popup.w - paddingX - 15, itemY + itemHeight / 2);
        }
        
        ctx.restore();
    });
}

/**
 * 🟢 [批次24] 绘制榜单弹窗
 */
function drawLeaderboardPopup() {
    const popup = getPopupLayout('leaderboard');
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "🏆 本地榜单");
    
    if (!state.records) {
        state.records = {
            weeklyKey: null,
            byLevel: {},
            topRuns: []
        };
    }
    
    let y = popup.py + 60;
    ctx.font = "bold 16px Arial";
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9C27B0';
    ctx.fillText("本周 Top 10", popup.px + 20, y);
    y += 30;
    
    // 显示本周 Top 10
    const topRuns = (state.records.topRuns || []).slice(0, 10);
    if (topRuns.length === 0) {
        ctx.font = "12px Arial";
        ctx.fillStyle = '#999';
        ctx.fillText("暂无记录", popup.px + 20, y);
        y += 30;
    } else {
        ctx.font = "12px Arial";
        topRuns.forEach((run, idx) => {
            const rank = idx + 1;
            const rankColor = rank === 1 ? '#FFD700' : (rank === 2 ? '#C0C0C0' : (rank === 3 ? '#CD7F32' : '#666'));
            ctx.fillStyle = rankColor;
            ctx.fillText(`${rank}. 关卡${run.levelId} - 评分: ${run.score} (${Math.floor(run.time)}s)`, popup.px + 20, y);
            y += 22;
        });
    }
    
    y += 20;
    ctx.font = "bold 16px Arial";
    ctx.fillStyle = '#9C27B0';
    ctx.fillText("各关最佳", popup.px + 20, y);
    y += 30;
    
    // 显示各关最佳记录
    const byLevel = state.records.byLevel || {};
    const levelIds = Object.keys(byLevel).map(Number).sort((a, b) => a - b);
    if (levelIds.length === 0) {
        ctx.font = "12px Arial";
        ctx.fillStyle = '#999';
        ctx.fillText("暂无记录", popup.px + 20, y);
    } else {
        ctx.font = "11px Arial";
        levelIds.forEach(levelId => {
            const record = byLevel[levelId];
            ctx.fillStyle = '#333';
            ctx.fillText(`关卡${levelId}: 最高${record.bestScore}分 | 最快${Math.floor(record.bestTime)}s | 最多${Math.floor(record.bestMoney)}金币`, popup.px + 20, y);
            y += 20;
        });
    }
    
    // 关闭按钮
    const closeBtn = { x: popup.px + popup.w - 45, y: popup.py + 12, w: 30, h: 30 };
    drawPrettyButton({ x: closeBtn.x, y: closeBtn.y, w: closeBtn.w, h: closeBtn.h, text: "×", colorType: 'blue', r: 15 }); // 关闭按钮使用蓝色
}

/**
 * 🟢 [批次20] 绘制调试面板
 */
function drawDebugPanel() {
    const popup = getPopupLayout('debug');
    drawPopupPanel(popup.px, popup.py, popup.w, popup.h, "🐛 DEBUG 面板");
    
    let y = popup.py + 60;
    ctx.font = "14px Arial";
    ctx.textAlign = 'left';
    ctx.fillStyle = '#333';
    
    // 关卡参数
    ctx.fillText(`关卡: ${state.levelConfig?.id || 'N/A'}`, popup.px + 20, y);
    y += 25;
    ctx.fillText(`目标: ${state.levelConfig?.moneyTarget || 0}`, popup.px + 20, y);
    y += 25;
    ctx.fillText(`上限: ${state.levelDuckweedCap || 0}`, popup.px + 20, y);
    y += 25;
    ctx.fillText(`增长: ${state.levelDuckweedGrowthPerSec || 0}/s`, popup.px + 20, y);
    y += 25;
    ctx.fillText(`罚款: ${state.levelOverflowFinePerSec || 0}/s`, popup.px + 20, y);
    y += 25;
    ctx.fillText(`寒冷: ${state.levelClimate?.cold ? '是' : '否'}`, popup.px + 20, y);
    y += 25;
    ctx.fillText(`夜晚: ${state.isNight ? '是' : '否'}`, popup.px + 20, y);
    y += 30;
    
    // 实时状态
    ctx.font = "bold 16px Arial";
    ctx.fillText("实时状态:", popup.px + 20, y);
    y += 25;
    ctx.font = "14px Arial";
    ctx.fillText(`浮萍: ${state.plants.length}`, popup.px + 20, y);
    y += 25;
    ctx.fillText(`溢出: ${state.overflowPlants || 0}`, popup.px + 20, y);
    y += 25;
    ctx.fillText(`金币: ${state.money.toFixed(2)}`, popup.px + 20, y);
    y += 25;
    ctx.fillText(`水面鸭: ${state.ducks.filter(d => d && d.onField).length}`, popup.px + 20, y);
    y += 25;
    ctx.fillText(`鸭棚鸭: ${state.ducks.filter(d => d && !d.onField).length}`, popup.px + 20, y);
    y += 30;
    
    // 🟢 [指令9.4] 经济日志（最近5条）
    ctx.font = "bold 16px Arial";
    ctx.fillText("💰 经济日志:", popup.px + 20, y);
    y += 25;
    ctx.font = "12px Arial";
    const { getMoneyLog } = require('./economy.js');
    const moneyLog = getMoneyLog();
    if (moneyLog.length === 0) {
        ctx.fillStyle = '#9E9E9E';
        ctx.fillText("暂无记录", popup.px + 20, y);
        y += 20;
    } else {
        moneyLog.slice().reverse().forEach((log, idx) => {
            if (idx >= 5) return; // 最多显示5条
            const timeAgo = Math.floor((Date.now() - log.time) / 1000);
            const timeText = timeAgo < 60 ? `${timeAgo}秒前` : `${Math.floor(timeAgo / 60)}分钟前`;
            const sign = log.amount >= 0 ? '+' : '';
            const color = log.amount >= 0 ? '#4CAF50' : '#F44336';
            ctx.fillStyle = color;
            ctx.fillText(
                `${sign}${log.amount.toFixed(2)} (${log.reason}) - ${timeText}`,
                popup.px + 20,
                y
            );
            y += 18;
        });
    }
    ctx.fillStyle = '#333';
    y += 10;
    
    // 快捷按钮
    ctx.font = "bold 16px Arial";
    ctx.fillText("快捷操作:", popup.px + 20, y);
    y += 30;
    
    const btnW = 120;
    const btnH = 35;
    const btnGap = 10;
    let btnX = popup.px + 20;
    let btnY = y;
    
    // +100 金币
    drawPrettyButton({ x: btnX, y: btnY, w: btnW, h: btnH, text: "+100金币", colorType: 'green', r: 8 });
    btnX += btnW + btnGap;
    // -100 金币
    drawPrettyButton({ x: btnX, y: btnY, w: btnW, h: btnH, text: "-100金币", colorType: 'blue', r: 8 }); // 调试按钮使用蓝色
    btnX = popup.px + 20;
    btnY += btnH + btnGap;
    // +50 浮萍
    drawPrettyButton({ x: btnX, y: btnY, w: btnW, h: btnH, text: "+50浮萍", colorType: 'blue', r: 8 });
    btnX += btnW + btnGap;
    // 清空浮萍
    drawPrettyButton({ x: btnX, y: btnY, w: btnW, h: btnH, text: "清空浮萍", colorType: 'orange', r: 8 });
    btnX = popup.px + 20;
    btnY += btnH + btnGap;
    // 通关
    drawPrettyButton({ x: btnX, y: btnY, w: btnW, h: btnH, text: "立即通关", colorType: 'blue', r: 8 });
    btnX += btnW + btnGap;
    // 下一关
    drawPrettyButton({ x: btnX, y: btnY, w: btnW, h: btnH, text: "下一关", colorType: 'blue', r: 8 });
    
    // 关闭按钮
    const closeBtn = { x: popup.px + popup.w - 45, y: popup.py + 12, w: 30, h: 30 };
    drawPrettyButton({ x: closeBtn.x, y: closeBtn.y, w: closeBtn.w, h: closeBtn.h, text: "×", colorType: 'blue', r: 15 }); // 关闭按钮使用蓝色
}

/**
 * 🎨 [深度UI优化] 绘制情报带 UI (Ticker)
 * 在屏幕顶部（Top Bar 下方）绘制一个半透明黑底的长条
 */
function drawTickerUI() {
    if (!state.ticker || !state.ticker.current) return;
    
    const hud = getTopHudLayout();
    const topBar = hud.topBar;
    // 🛑 [修复重叠] 调整位置：检查跑马灯是否显示，动态调整位置
    const { topOffset } = require('./env.js');
    let tickerY;
    if (state._tipsMarquee && state._tipsMarquee.currentText) {
        // 如果跑马灯显示，ticker在跑马灯下方
        const marqueeY = topOffset + hud.topHeight + 15;
        const marqueeH = 24;
        tickerY = marqueeY + marqueeH + 8; // 跑马灯下方8px间距
    } else {
        // 如果跑马灯不显示，ticker紧贴顶部栏下方
        tickerY = topBar.y + topBar.h + 4; // Top Bar 下方4px
    }
    const tickerH = 28;
    const tickerW = screenWidth - 40;
    const tickerX = 20;
    
    // 半透明黑底
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.beginPath();
    ctx.roundRect(tickerX, tickerY, tickerW, tickerH, 8);
    ctx.fill();
    
    // 根据类型设置文字颜色
    const typeColors = {
        'critical': '#F44336',  // 红色
        'money': '#FFD54F',     // 黄色/金色
        'env': '#2196F3',       // 蓝色
        'info': '#FFFFFF'       // 白色
    };
    
    const textColor = typeColors[state.ticker.current.type] || '#FFFFFF';
    
    // 淡入淡出动画（基于显示时间）
    const progress = state.ticker.current.duration > 0 
        ? Math.min(1, state.ticker.timer / state.ticker.current.duration)
        : 1;
    const fadeIn = Math.min(1, progress * 10); // 前10%淡入
    const fadeOut = progress > 0.9 ? (1 - progress) * 10 : 1; // 后10%淡出
    const alpha = Math.min(fadeIn, fadeOut);
    
    ctx.globalAlpha = alpha;
    ctx.font = '14px Arial';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    
    // 绘制文本（居中）
    const textX = tickerX + 12;
    const textY = tickerY + tickerH / 2;
    ctx.strokeText(state.ticker.current.text, textX, textY);
    ctx.fillText(state.ticker.current.text, textX, textY);
    
    ctx.restore();
}
