/**
 * 🎨 UI布局统一源 (v1.0)
 * 统一所有UI坐标计算，彻底解决点击错位问题
 */
const { screenWidth, screenHeight, topOffset } = require('./env.js');

// 🟢 [UI布局] 以 750×1334 为设计基准：等比缩放 + 居中（避免比例被拉伸导致“很丑”）
const DESIGN_W = 750;
const DESIGN_H = 1334;
const scale = Math.min(
    screenWidth / DESIGN_W,
    Math.max(0.2, (screenHeight - topOffset) / DESIGN_H)
);
// 🟢 顶部对齐（不再垂直居中），避免 HUD “飘”导致不协调
const offsetX = Math.round((screenWidth - DESIGN_W * scale) / 2);
const offsetY = Math.round(topOffset);
const X = (v) => Math.round(offsetX + v * scale);
const Y = (v) => Math.round(offsetY + v * scale);
const W = (v) => Math.round(v * scale);
const H = (v) => Math.round(v * scale);

/**
 * 🟢 [资源重构] 获取顶部HUD布局（750×1334竖屏原型图）
 * @returns {Object} 包含头像、名字、等级、金币、进度条等位置信息
 */
function getTopHudLayout() {
    // 🎯 Cursor UI 指令：顶部状态栏重构（扩大高度以容纳倍率信息）
    // 🟢 [UI调整] 顶部HUD高度缩小，四周留5px内边距，底部减少30px
    // ✅ [优化内边距] 底部增加内边距，避免紧凑
    const topHeight = 110; // 从140减少30px到110，因为内容重新排版后底部空了一大块
    const topBar = { x: 0, y: topOffset, w: screenWidth, h: topHeight };

    // 左侧卡片（x:20, y:20, w:260, h:80）
    // ✅ [优化内边距] 底部增加内边距，避免紧凑
    const bottomPadding = 8; // 底部内边距
    const leftCard = {
        x: 20,
        y: topOffset + 5, // 🟢 [UI调整] 顶部HUD内边距5px
        w: 260,
        h: 80 - bottomPadding, // 减少高度，留出底部内边距
        r: 16
    };

    // 右侧经济卡片（x:屏宽-300, y:20, w:280, h:80）
    const econCard = {
        x: Math.max(20, screenWidth - 300),
        y: topOffset + 5, // 🟢 [UI调整] 顶部HUD内边距5px
        w: 280,
        h: 80 - bottomPadding, // 减少高度，留出底部内边距
        r: 16
    };

    // 🟢 [优化] 金币/目标锚点（用于飞行动画的终点）- 确保始终在右上角
    // 金币显示在右上角，所以锚点应该在右上角，而不是跟随econCard（可能因屏幕宽度较小而偏左）
    const coinAnchorX = Math.max(econCard.x + 28, screenWidth - 100);  // 确保在右上角区域
    const coinAnchor = { x: coinAnchorX, y: econCard.y + 26 };
    const targetAnchor = { x: coinAnchorX, y: econCard.y + 58 };

    return { topHeight, topBar, leftCard, econCard, coinAnchor, targetAnchor };
}

/**
 * 🟢 [资源重构] 获取右侧图标布局（750×1334竖屏原型图）
 * 右侧菜单容器：x=750-20-120, y=160, w=120, h=520（5个按钮等间距）
 * @returns {Object} 包含鸭棚/商店/任务/暂停/设置按钮的rect
 */
function getRightIconLayout() {
    // C1：右侧 5 个按钮（从上到下）
    const iconSize = 48;
    // 🟢 [UI调整] 图标间距缩小20%，检查重叠问题
    const iconGap = Math.floor(26 * 0.8); // 26 * 0.8 = 20.8，约21
    const rightX = screenWidth - 18 - iconSize;
    // 🟢 [UI调整] 第一个图标位置调整，确保不和其他UI元素重叠
    const firstIconY = topOffset + 150; // 从110调整到150，避开顶部HUD（高度140+5px内边距）

    // 🟢 [优化] 按钮上移2px，底下的圆形不变
    const buttonOffsetY = -2;
    return {
        iconSize,
        iconGap,
        rightX,
        firstIconY,
        // barn（可留但不是必须）
        barn: { x: rightX, y: firstIconY + (iconSize + iconGap) * 0 + buttonOffsetY, w: iconSize, h: iconSize },
        // supply（由原 shop+bag 合并）
        supply: { x: rightX, y: firstIconY + (iconSize + iconGap) * 1 + buttonOffsetY, w: iconSize, h: iconSize },
        // warehouse（生鲜仓库：蛋/产品）
        warehouse: { x: rightX, y: firstIconY + (iconSize + iconGap) * 2 + buttonOffsetY, w: iconSize, h: iconSize },
        // quest
        quest: { x: rightX, y: firstIconY + (iconSize + iconGap) * 3 + buttonOffsetY, w: iconSize, h: iconSize },
        // settings（暂停可合并进设置页）
        settings: { x: rightX, y: firstIconY + (iconSize + iconGap) * 4 + buttonOffsetY, w: iconSize, h: iconSize },
        // 兼容：Level 4 夜晚"跳过黑夜(AD)"按钮
        nightSkip: { x: screenWidth - 18 - 130, y: topOffset + 110 + (iconSize + iconGap) * 5, w: 130, h: 40 }
    };
}

/**
 * 🟢 [资源重构] 获取底部控制布局（750×1334竖屏原型图）
 * 底部密度条：x=20, y=1334-210, w=750-40-220, h=52
 * 底部环境胶囊：x=750-20-200, y=1334-210, w=200, h=52
 * 事件条：x=20, y=1334-145, w=710, h=60
 * 快捷购买条：x=20, y=1334-75, w=710, h=45
 * @returns {Object} 包含太阳滑条、密度条、环境胶囊、事件条、快捷购买条等rect
 */
function getBottomControlsLayout() {
    // C1：新底部结构（复合条 + 两按钮）
    // 🟢 [需求] 底部区域距离底部20px
    const safeBottom = 20; // 距离底部20px
    
    const combinedW = screenWidth * 0.86;
    const combinedX = (screenWidth - combinedW) / 2;
    const combinedH = 24;
    const splitX = combinedX + combinedW * 0.55; // 左环境55%，右风险45%

    const btnH = Math.floor(66 * 0.7 * 1.2); // 🟢 高度增加20%（原66*0.7，现增加20%）
    const gap = 14;
    const btnW = (combinedW - gap) / 2;
    
    // 🟢 [需求] 从底部向上计算：按钮底部距离屏幕底边20px
    const btnY = screenHeight - safeBottom - btnH;
    const combinedY = btnY - 40; // 复合条在按钮上方40px
    const panelTopY = combinedY - 18; // 面板顶部在复合条上方18px
    const bottomPanelH = screenHeight - panelTopY - safeBottom; // 计算实际面板高度

    // 密度条（生态进度条）
    const densityBarW = combinedW * 0.55; // 左55%
    const densityBarX = combinedX;
    const densityBarY = combinedY;
    const densityBarH = combinedH;
    
    // 环境胶囊（包含太阳滑条）
    const envCapsuleW = combinedW * 0.45; // 右45%
    const envCapsuleX = combinedX + densityBarW;
    const envCapsuleY = combinedY;
    const envCapsuleH = combinedH;
    
    // 太阳滑条（在环境胶囊内）
    const sunTrackW = envCapsuleW - 20;
    const sunTrackX = envCapsuleX + 10;
    const sunTrackY = envCapsuleY + Math.floor(envCapsuleH * 0.3);
    const sunTrackH = Math.max(8, Math.floor(envCapsuleH * 0.4));
    const sunIconSize = 20;
    const sunIconOffset = sunIconSize / 2;

    return {
        bottomPanelH,
        safeBottom,
        panelTopY,
        combinedBar: { x: combinedX, y: combinedY, w: combinedW, h: combinedH, splitX },
        buyBtn: { x: combinedX, y: btnY, w: btnW, h: btnH },
        barnBtn: { x: combinedX + btnW + gap, y: btnY, w: btnW, h: btnH },
        // 密度条（生态进度条）
        density: { x: densityBarX, y: densityBarY, w: densityBarW, h: densityBarH },
        // 环境胶囊
        envCapsule: { x: envCapsuleX, y: envCapsuleY, w: envCapsuleW, h: envCapsuleH },
        // 太阳滑条
        sun: {
            trackX: sunTrackX,
            trackY: sunTrackY,
            trackW: sunTrackW,
            trackH: sunTrackH,
            sunIconSize: sunIconSize,
            sunIconOffset: sunIconOffset
        }
    };
}

// 🎯 金币 UI 锚点（用于金币飞行动画）
function getCoinUIAnchor() {
    return getTopHudLayout().coinAnchor;
}

/**
 * 获取弹窗布局
 * @param {string} type - 弹窗类型: rank/guide/warehouse/bag/dog/shop/paused/story/levelUp
 * @returns {Object} 包含 w/h/px/py/closeRect
 */
function getPopupLayout(type) {
    let w, h;
    
    switch(type) {
        case 'rank':
            w = screenWidth * 0.9;
            h = screenHeight * 0.68;
            break;
        case 'guide':
            w = screenWidth * 0.85;
            h = 400;
            break;
        case 'warehouse':
            w = 320;
            h = 520;
            break;
        case 'bag':
            w = 320;
            h = 460;
            break;
        case 'dog':
            w = 300;
            h = 380;
            break;
        case 'shop':
            w = screenWidth * 0.9;
            h = screenHeight * 0.7;
            break;
        case 'paused':
            w = screenWidth * 0.85;
            // 🟢 [已删除] 研究系统已移除，恢复原始高度
            h = 460; // 研究按钮已删除，恢复原始高度
            break;
        case 'settings':
            // 从配置文件读取尺寸（所有值都是百分比）
            const settingsConfig = require('./ui/settings_modal_config.js').modal;
            w = screenWidth * settingsConfig.width;
            h = screenWidth * settingsConfig.height; // 改为百分比
            break;
        case 'story':
            w = screenWidth * 0.88;
            h = 520;
            break;
        case 'levelUp':
            // 🟢 [修复] 升级/通关弹窗内容较多（任务进度+战术总结+三按钮），使用大弹窗避免错位溢出
            w = screenWidth * 0.90;
            h = screenHeight * 0.78;
            break;
        case 'livestock':
            w = 320;
            h = 400;
            break;
        case 'barn':
            w = 340;
            h = 520;
            break;
        case 'duckTypeSelect':
            w = screenWidth * 0.92; // 增大弹窗宽度以容纳宫格
            h = screenHeight * 0.75; // 增大弹窗高度
            break;
        case 'leaderboard':
            w = screenWidth * 0.9;
            h = screenHeight * 0.7;
            break;
        case 'dex':
            w = screenWidth * 0.85;
            h = screenHeight * 0.7;
            break;
        case 'quests':
            w = screenWidth * 0.85;
            h = screenHeight * 0.7;
            break;
        default:
            w = 320;
            h = 400;
    }
    
    let px = (screenWidth - w) / 2;
    let py = (screenHeight - h) / 2;
    
    // 关闭按钮：扩大热区 +12px
    // 🟢 [修复] 关闭按钮坐标：与 drawBarnPopupGlass 中的实际绘制位置保持一致
    // 注意：drawBarnPopupGlass 中 cy = actualY + 10，而 actualY = y + transform.y
    // 为了简化，我们使用 py + 10，因为动画结束后 transform.y 通常是 0
    let closeSize = 34;
    let closeX = px + w - closeSize - 10;
    let closeY = py + 10; // 与 drawBarnPopupGlass 中的 cy = actualY + 10 保持一致（transform.y=0时）
    let closeRect = {
        x: closeX - 12,
        y: closeY - 12,
        w: closeSize + 24,
        h: closeSize + 24
    };
    
    return {
        w,
        h,
        px,
        py,
        closeRect
    };
}

/**
 * 获取背包网格布局
 * @returns {Object} 包含格子size、gap、startX/startY、翻页按钮rect、Use/Sell按钮rect
 */
function getBagGridLayout() {
    const popup = getPopupLayout('bag');
    const cols = 3;
    const rows = 3;
    const gap = 15;
    const slotSize = (popup.w - 40 - (cols - 1) * gap) / cols;
    const startX = popup.px + 20;
    const startY = popup.py + 80;
    const gridHeight = 3 * (slotSize + gap);
    const pageY = startY + gridHeight - 10;
    const arrowSize = 40;
    
    return {
        cols,
        rows,
        gap,
        slotSize,
        startX,
        startY,
        gridHeight,
        pageY,
        arrowSize,
        leftArrow: {
            x: popup.px + 10,
            y: pageY,
            w: arrowSize,
            h: arrowSize
        },
        rightArrow: {
            x: popup.px + popup.w - 50,
            y: pageY,
            w: arrowSize,
            h: arrowSize
        },
        useButton: {
            w: 80,
            h: 36,
            // 位置在render时动态计算（根据selectedItem）
        },
        sellButton: {
            w: 80,
            h: 36,
            // 位置在render时动态计算（根据selectedItem）
        },
        bottomY: startY + gridHeight + 20
    };
}

/**
 * 获取商店布局
 * @returns {Object} 包含商品网格、翻页按钮等布局信息
 */
function getShopLayout() {
    const popup = getPopupLayout('shop');
    const PAGE_SIZE = 4;
    const itemW = (popup.w - 60) / 2;
    const itemH = 140;
    const startY = popup.py + 120;
    const arrowSize = 50;
    const arrowY = popup.py + popup.h - 110;
    
    return {
        popup,
        PAGE_SIZE,
        itemW,
        itemH,
        startY,
        arrowSize,
        arrowY,
        leftArrow: {
            x: popup.px + 30,
            y: arrowY,
            w: arrowSize,
            h: arrowSize
        },
        rightArrow: {
            x: popup.px + popup.w - 80,
            y: arrowY,
            w: arrowSize,
            h: arrowSize
        },
        buyButton: {
            x: screenWidth / 2 - 65,
            y: popup.py + popup.h - 70,
            w: 130,
            h: 42
        }
    };
}

/**
 * 获取排行榜布局
 * @returns {Object} 包含Tab、内容区域、同步按钮等布局信息
 */
function getRankLayout() {
    const popup = getPopupLayout('rank');
    const tabY = popup.py + 60;
    const tabW = (popup.w - 50) / 2;
    const tabH = 36;
    const tab1X = popup.px + 20;
    const tab2X = popup.px + 25 + tabW;
    const contentY = tabY + tabH + 12;
    const contentH = popup.h - 165;
    const btnY = popup.py + popup.h - 55;
    
    return {
        popup,
        tabY,
        tabW,
        tabH,
        tab1X,
        tab2X,
        contentY,
        contentH,
        syncButton: {
            x: (screenWidth - 140) / 2,
            y: btnY,
            w: 140,
            h: 40
        },
        closeButton: {
            x: popup.px + popup.w - 40,
            y: popup.py + 15,
            w: 30,
            h: 30
        }
    };
}

/**
 * 获取暂停菜单布局
 * @returns {Object} 包含所有按钮的布局信息
 */
function getPausedLayout() {
    const popup = getPopupLayout('paused');
    const btnW = popup.w - 60;
    const btnH = 50;
    const bx = popup.px + 30;
    const btnHalfW = (btnW - 15) / 2;
    const toggleY = popup.py + 80;
    
    return {
        popup,
        btnW,
        btnH,
        bx,
        btnHalfW,
        toggleY,
        musicButton: {
            x: bx,
            y: toggleY,
            w: btnHalfW,
            h: 42
        },
        audioButton: {
            x: bx + btnHalfW + 15,
            y: toggleY,
            w: btnHalfW,
            h: 42
        },
        resumeButton: {
            x: bx,
            y: toggleY + 65,
            w: btnW,
            h: btnH
        },
        saveExitButton: {
            x: bx,
            y: toggleY + 130,
            w: btnW,
            h: btnH
        },
        resetButton: {
            x: bx,
            y: toggleY + 195,
            w: btnW,
            h: btnH
        },
        // 🟢 [批次15/17] 模式切换和关卡分享码按钮
        modeSwitchButton: {
            x: bx,
            y: toggleY + 260,
            w: btnHalfW,
            h: 42
        },
        // 🟢 [已删除] 关卡码功能已移除
        // shareCodeButton 和 pasteCodeButton 已删除
        hardResetButton: {
            x: bx,
            y: toggleY + 360,
            w: btnW,
            h: btnH
        },
        closeButton: {
            x: popup.px + popup.w - 45,
            y: popup.py + 12,
            w: 30,
            h: 30
        }
    };
}

/**
 * 获取设置弹窗布局（美化版本）
 * 使用百分比配置计算位置，与实际绘制代码保持一致
 * 注意：必须与 drawModal() 的位置计算逻辑完全一致（包括 minMarginX/Y 的处理）
 */
function getSettingsLayout() {
    const CONFIG = require('./ui/settings_modal_config.js');
    const { screenWidth, screenHeight } = require('./env.js');
    
    // 与 drawModal() 完全一致的位置计算
    const w = screenWidth * CONFIG.modal.width;
    const h = screenWidth * CONFIG.modal.height;
    
    // 居中计算（与 drawModal 一致）
    let x = Math.floor((screenWidth - w) / 2);
    let y = Math.floor((screenHeight - h) / 2);
    
    // 应用最小边距（与 drawModal 一致）
    const minMarginX = screenWidth * CONFIG.modal.minMarginX;
    const minMarginY = screenWidth * CONFIG.modal.minMarginY;
    if (minMarginX !== undefined) {
        x = Math.max(minMarginX, x);
        x = Math.min(x, screenWidth - w - minMarginX);
    }
    if (minMarginY !== undefined) {
        y = Math.max(minMarginY, y);
        y = Math.min(y, screenHeight - h - minMarginY);
    }
    
    // actualY = y + offsetY，动画结束后 offsetY = 0，所以 actualY = y
    const actualY = y;
    
    // 使用百分比配置计算实际像素值（与 drawModal 中的 contentRect 计算一致）
    const contentRectX = x + 20; // Modal组件中 contentRect.x = x + 20
    const contentRectY = actualY + 60; // Modal组件中 contentRect.y = actualY + 60 (titleHeight = 60)
    const contentRectW = w - 40; // Modal组件中 contentRect.w = w - 40
    
    // 开关按钮位置（使用百分比配置）
    const toggleY = contentRectY + screenWidth * CONFIG.content.startY;
    const toggleH = screenWidth * CONFIG.toggle.height;
    const toggleGap = screenWidth * CONFIG.toggle.gap;
    const toggleW = (contentRectW - toggleGap) / 2;
    
    // 主功能按钮位置（使用百分比配置）
    const buttonY = toggleY + toggleH + screenWidth * CONFIG.button.gap;
    const buttonH = screenWidth * CONFIG.button.height;
    const buttonGap = screenWidth * CONFIG.button.gap;
    const buttonW = contentRectW;
    
    // 关闭按钮（使用layout配置中的固定值）
    const closeSize = CONFIG.layout.closeSize;

    const popup = { px: x, py: actualY, w: w, h: h };
    
    return {
        popup,
        musicButton: {
            x: contentRectX,
            y: toggleY,
            w: toggleW,
            h: toggleH
        },
        audioButton: {
            x: contentRectX + toggleW + toggleGap,
            y: toggleY,
            w: toggleW,
            h: toggleH
        },
        resumeButton: {
            x: contentRectX,
            y: buttonY,
            w: buttonW,
            h: buttonH
        },
        saveExitButton: {
            x: contentRectX,
            y: buttonY + (buttonH + buttonGap),
            w: buttonW,
            h: buttonH
        },
        resetButton: {
            x: contentRectX,
            y: buttonY + 2 * (buttonH + buttonGap),
            w: buttonW,
            h: buttonH
        },
        hardResetButton: {
            x: contentRectX,
            y: buttonY + 3 * (buttonH + buttonGap),
            w: buttonW,
            h: buttonH
        },
        closeButton: {
            x: x + w - closeSize - CONFIG.layout.closeOffsetX,
            y: actualY + CONFIG.layout.closeOffsetY,
            w: closeSize,
            h: closeSize
        },
        header: {
            iconY: actualY + CONFIG.layout.headerIconY,
            titleY: actualY + CONFIG.layout.headerTitleY
        }
    };
}

/**
 * 获取狗狗弹窗布局
 * @returns {Object} 包含抚摸/解雇按钮的布局信息
 */
function getDogPopupLayout() {
    const popup = getPopupLayout('dog');
    const btnW1 = 100;
    const btnH1 = 36;
    
    return {
        popup,
        petButton: {
            x: popup.px + 30,
            y: popup.py + popup.h - 70,
            w: btnW1,
            h: btnH1
        },
        dismissButton: {
            x: popup.px + popup.w - 30 - btnW1,
            y: popup.py + popup.h - 70,
            w: btnW1,
            h: btnH1
        }
    };
}

/**
 * 获取仓库弹窗布局
 * @returns {Object} 包含出售按钮的布局信息
 */
function getWarehouseLayout() {
    const popup = getPopupLayout('warehouse');
    
    return {
        popup,
        sellButton: {
            x: (screenWidth - 150) / 2,
            y: popup.py + popup.h - 75,
            w: 150,
            h: 48
        }
    };
}

/**
 * 获取开始页面布局
 * @returns {Object} 包含开始按钮、图标按钮等布局信息
 */
function getStartLayout() {
    let logoW = 320;
    let logoH = 160;
    let logoX = (screenWidth - logoW) / 2;
    let logoY = topOffset + 20;
    let pW = screenWidth * 0.85;
    let pH = pW * 1.3;
    let pX = (screenWidth - pW) / 2;
    let pY = logoY + logoH + 20;
    let avatarSize = 80;
    let avatarX = screenWidth / 2 - avatarSize / 2;
    let avatarY = pY + 30;
    // 🟢 [需求] 开始游戏按钮宽度自适应，字号和高度增大
    // 估算文本宽度：28px字号，"开始游戏"约4个字符，每个中文字符约28px，加上内边距
    const estimatedTextWidth = 4 * 28; // 估算宽度（中文字符）
    const btnPadding = 50; // 左右内边距（增大）
    const btnW = Math.max(220, estimatedTextWidth + btnPadding); // 最小宽度220，根据文本自适应
    const btnH = 70; // 增大高度（从54改为70）
    const btnX = (screenWidth - btnW) / 2;
    const btnY = pY + pH * 0.40;
    let iconSize = 50;
    let gap = 16;
    let totalW = iconSize * 4 + gap * 3;
    let startX = (screenWidth - totalW) / 2;
    let iconY = btnY + btnH + 35;
    
    // 🟢 [批次15] 模式选择按钮布局
    let modeBtnW = 160;
    let modeBtnH = 44;
    let modeBtnGap = 12;
    let modeStartY = btnY + btnH + 30;
    let campaignBtnY = modeStartY;
    let endlessBtnY = campaignBtnY + modeBtnH + modeBtnGap;
    let dailyBtnY = endlessBtnY + modeBtnH + modeBtnGap;
    
    return {
        logo: { x: logoX, y: logoY, w: logoW, h: logoH },
        panel: { x: pX, y: pY, w: pW, h: pH },
        avatar: { x: avatarX, y: avatarY, size: avatarSize },
        startButton: { x: btnX, y: btnY, w: btnW, h: btnH },
        // 🟢 [批次15] 模式选择按钮
        modeButtons: {
            campaign: { x: (screenWidth - modeBtnW) / 2, y: campaignBtnY, w: modeBtnW, h: modeBtnH },
            endless: { x: (screenWidth - modeBtnW) / 2, y: endlessBtnY, w: modeBtnW, h: modeBtnH },
            daily: { x: (screenWidth - modeBtnW) / 2, y: dailyBtnY, w: modeBtnW, h: modeBtnH }
        },
        icons: {
            rank: { x: startX, y: iconY, w: iconSize, h: iconSize },
            gameClub: { x: startX + iconSize + gap, y: iconY, w: iconSize, h: iconSize },
            guide: { x: startX + (iconSize + gap) * 2, y: iconY, w: iconSize, h: iconSize },
            mail: { x: startX + (iconSize + gap) * 3, y: iconY, w: iconSize, h: iconSize }
        }
    };
}

/**
 * 获取升级弹窗布局
 * @returns {Object} 包含继续按钮的布局信息
 */
function getLevelUpLayout() {
    const popup = getPopupLayout('levelUp');
    const btnW = 180;
    const btnH = 56;
    const gap = 15;
    const x = (screenWidth - btnW) / 2;
    const singleY = popup.py + popup.h - 70;
    // 三按钮（下一关/重试/返回大厅）时：把第一颗按钮上移，保证都在弹窗内
    const stackTopY = singleY - (btnH + gap) * 2;

    return {
        popup,
        btnW,
        btnH,
        gap,
        // 单按钮：继续挑战
        continueButton: { x, y: singleY, w: btnW, h: btnH },
        // 三按钮：顶部按钮（下一关）
        continueButtonStackTop: { x, y: stackTopY, w: btnW, h: btnH }
    };
}

/**
 * 获取剧情弹窗布局
 * @returns {Object} 包含确定按钮的布局信息
 */
function getStoryLayout() {
    const popup = getPopupLayout('story');
    
    return {
        popup,
        confirmButton: {
            x: (screenWidth - 160) / 2,
            y: popup.py + popup.h - 75,
            w: 160,
            h: 50
        },
        closeButton: {
            x: popup.px + popup.w - 45,
            y: popup.py + 12,
            w: 30,
            h: 30
        }
    };
}

/**
 * 获取指南弹窗布局
 * @returns {Object} 包含我知道了按钮的布局信息
 */
function getGuideLayout() {
    const popup = getPopupLayout('guide');
    
    return {
        popup,
        okButton: {
            x: (screenWidth - 160) / 2,
            y: popup.py + popup.h - 60,
            w: 160,
            h: 44
        }
    };
}

/**
 * 获取游戏结束布局
 * @returns {Object} 包含重新开始按钮的布局信息
 */
function getGameOverLayout() {
    let cx = screenWidth / 2;
    let cy = screenHeight / 2;
    let failW = 300;
    let failH = 300;
    let btnW = 180;
    let btnH = 56;
    
    return {
        fail: {
            x: cx - failW / 2,
            y: cy - 220,
            w: failW,
            h: failH
        },
        restartButton: {
            x: cx - btnW / 2,
            y: cy + 130,
            w: btnW,
            h: btnH
        }
    };
}

/**
 * 🟢 [批次7] 获取鸭棚弹窗布局
 * @returns {Object} 包含弹窗、列表项、按钮等布局信息
 */
function getBarnPopupLayout() {
    const popup = getPopupLayout('barn');
    const itemH = 60;
    const itemGap = 8;
    const startY = popup.py + 80;
    const itemW = popup.w - 40;
    const btnW = 60;
    const btnH = 32;
    const btnGap = 8;
    
    return {
        popup,
        itemH,
        itemGap,
        startY,
        itemW,
        btnW,
        btnH,
        btnGap,
        // 分页按钮
        pageSize: 6, // 每页显示6条
        prevButton: {
            x: popup.px + 20,
            y: popup.py + popup.h - 50,
            w: 80,
            h: 36
        },
        nextButton: {
            x: popup.px + popup.w - 100,
            y: popup.py + popup.h - 50,
            w: 80,
            h: 36
        }
    };
}

/**
 * 🟢 [批次10] 获取鸭子类型选择弹窗布局
 * @returns {Object} 包含弹窗、类型按钮等布局信息
 */
function getDuckTypeSelectLayout() {
    const popup = getPopupLayout('duckTypeSelect');
    
    // 🟢 [宫格布局] 使用3列布局，每页显示更多鸭子
    const cols = 3; // 3列
    const cardGap = 12; // 卡片间距
    const contentPadding = 20; // 内容边距
    const headerH = 50; // 顶部空间（Tab下方）
    const footerH = 60; // 底部空间（分页按钮）
    const contentH = popup.h - headerH - footerH;
    
    // 计算卡片尺寸
    const availableW = popup.w - contentPadding * 2;
    const cardW = Math.floor((availableW - (cols - 1) * cardGap) / cols);
    const cardH = 140; // 固定卡片高度
    const rows = Math.floor((contentH + cardGap) / (cardH + cardGap));
    const perPage = cols * rows; // 每页显示数量
    
    const startY = popup.py + headerH;
    const pagerY = popup.py + popup.h - 50;
    const pagerBtnW = 110;
    const pagerBtnH = 34;
    const prevButton = { x: popup.px + 20, y: pagerY, w: pagerBtnW, h: pagerBtnH };
    const nextButton = { x: popup.px + popup.w - 20 - pagerBtnW, y: pagerY, w: pagerBtnW, h: pagerBtnH };

    return {
        popup,
        cols,
        rows,
        cardW,
        cardH,
        cardGap,
        contentPadding,
        startY,
        perPage,
        prevButton,
        nextButton
    };
}

module.exports = {
    getTopHudLayout,
    getRightIconLayout,
    getBottomControlsLayout,
    getCoinUIAnchor,
    getPopupLayout,
    getBagGridLayout,
    getShopLayout,
    getRankLayout,
    getPausedLayout,
    getSettingsLayout,
    getDogPopupLayout,
    getWarehouseLayout,
    getStartLayout,
    getLevelUpLayout,
    getStoryLayout,
    getGuideLayout,
    getGameOverLayout,
    getBarnPopupLayout,
    getDuckTypeSelectLayout
};
