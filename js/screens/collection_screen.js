/**
 * 📚 图鉴/收藏屏幕
 * 显示鸭子总览、已解锁类型等（占位实现）
 */
const { screenWidth, screenHeight, topOffset, ctx } = require('../env.js');
const { state } = require('../model.js');
const { IMG } = require('../resources.js');
const { drawText, drawBackgroundCover } = require('../utils.js');
const { drawPanel } = require('../ui_primitives.js');
const { UI_COLORS, UI_FONTS } = require('../ui_theme.js');

/**
 * 更新图鉴屏幕逻辑
 */
function updateCollectionScreen() {
    // 占位：暂无需要更新的逻辑
}

/**
 * 绘制图鉴屏幕
 */
function drawCollectionScreen() {
    // 背景
    drawBackgroundCover(IMG.bg_lobby || IMG.bg);
    
    // 标题
    const titleY = topOffset + 40;
    drawText('📚 图鉴', screenWidth / 2, titleY, 32, UI_COLORS.uiText, {
        stroke: true,
        strokeColor: UI_COLORS.uiTextDark,
        strokeWidth: 3
    });
    
    // 占位内容
    const contentY = topOffset + 120;
    drawText('图鉴功能开发中...', screenWidth / 2, contentY, 18, UI_COLORS.uiTextMuted);
    
    // 返回按钮提示
    const hintY = screenHeight - 60;
    drawText('点击返回按钮返回大厅', screenWidth / 2, hintY, 14, UI_COLORS.uiTextMuted);
}

module.exports = {
    updateCollectionScreen,
    drawCollectionScreen
};
