/**
 * ⚙️ 设置弹窗
 * 🎨 使用新的 Modal 组件系统，按照设计规范实现
 */
const { screenWidth, screenHeight, ctx } = require('../env.js');
const { state } = require('../model.js');
const { drawText, drawSafe } = require('../utils.js');
const { drawModal } = require('../../components/components/Modal.js');
const { drawButton } = require('../../components/components/Button.js');
const { AUDIO } = require('../resources.js');
const { saveGame } = require('../logic.js');
const modalManager = require('./modal_manager.js');
const CONFIG = require('./settings_modal_config.js');

/**
 * 绘制设置弹窗
 */
function drawSettingsModal() {
    const modal = state.modal;
    if (!modal || modal.type !== 'settings') return;
    
    const settings = state.settings || { bgm: true, audio: true };
    
    // 使用新的 Modal 组件，蓝色主题
    // 所有尺寸基于屏幕宽度 screenWidth 的百分比
    const modalInfo = drawModal({
        id: 'settings',
        title: '设置 & 菜单',
        width: screenWidth * CONFIG.modal.width,
        height: screenWidth * CONFIG.modal.height, // 改为百分比
        showClose: true,
        showMask: true,
        animationProgress: 1,
        theme: 'blue', // 使用蓝色主题
        minMarginX: screenWidth * CONFIG.modal.minMarginX, // 改为百分比
        minMarginY: screenWidth * CONFIG.modal.minMarginY, // 改为百分比
        renderContent: (contentRect) => {
            // 绘制标题图标（蓝色圆形背景）
            const iconX = contentRect.x + screenWidth * CONFIG.title.iconOffsetX;
            const iconY = contentRect.y + screenWidth * CONFIG.title.iconOffsetY;
            const iconGlowRadius = screenWidth * CONFIG.title.iconGlowRadius;
            const iconOuterRadius = screenWidth * CONFIG.title.iconOuterRadius;
            const iconInnerRadius = screenWidth * CONFIG.title.iconInnerRadius;
            
            // 图标光环
            ctx.save();
            const glowGradient = ctx.createRadialGradient(iconX, iconY, 0, iconX, iconY, iconGlowRadius);
            glowGradient.addColorStop(0, CONFIG.icon.glowColor);
            glowGradient.addColorStop(0.5, CONFIG.icon.glowColor.replace('0.4', '0.2'));
            glowGradient.addColorStop(1, 'transparent');
            ctx.fillStyle = glowGradient;
            ctx.beginPath();
            ctx.arc(iconX, iconY, iconGlowRadius, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            
            // 图标背景（深蓝色圆形）
            ctx.save();
            ctx.fillStyle = CONFIG.icon.outerColor;
            ctx.beginPath();
            ctx.arc(iconX, iconY, iconOuterRadius, 0, Math.PI * 2);
            ctx.fill();
            
            // 内侧浅蓝色
            ctx.fillStyle = CONFIG.icon.innerColor;
            ctx.beginPath();
            ctx.arc(iconX, iconY, iconInnerRadius, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            
            // 音乐/音效开关区域
            const toggleY = contentRect.y + screenWidth * CONFIG.content.startY;
            const toggleH = screenWidth * CONFIG.toggle.height;
            const toggleGap = screenWidth * CONFIG.toggle.gap;
            const toggleW = (contentRect.w - toggleGap) / 2;
            
            // 音乐开关
            drawToggleButton({
                x: contentRect.x,
                y: toggleY,
                w: toggleW,
                h: toggleH,
                text: '🎵 音乐: ' + (settings.bgm ? '开' : '关'),
                isOn: settings.bgm
            });
            
            // 音效开关
            drawToggleButton({
                x: contentRect.x + toggleW + toggleGap,
                y: toggleY,
                w: toggleW,
                h: toggleH,
                text: '🔊 音效: ' + (settings.audio ? '开' : '关'),
                isOn: settings.audio
            });
            
            // 主功能按钮区域
            const buttonY = toggleY + toggleH + screenWidth * CONFIG.button.gap;
            const buttonH = screenWidth * CONFIG.button.height;
            const buttonGap = screenWidth * CONFIG.button.gap;
            const buttonW = contentRect.w;
            
            // 回到游戏按钮（水蓝色）
            drawActionButton({
                x: contentRect.x,
                y: buttonY,
                w: buttonW,
                h: buttonH,
                text: '回到游戏',
                variant: 'secondary'
            });
            
            // 保存并退出按钮（水蓝色）
            drawActionButton({
                x: contentRect.x,
                y: buttonY + (buttonH + buttonGap),
                w: buttonW,
                h: buttonH,
                text: '保存并退出',
                variant: 'secondary'
            });
            
            // 重置进度按钮（水蓝色）
            drawActionButton({
                x: contentRect.x,
                y: buttonY + 2 * (buttonH + buttonGap),
                w: buttonW,
                h: buttonH,
                text: '🔄 重置进度',
                variant: 'secondary'
            });
            
            // 重置账号按钮（金黄色/警告色）
            drawActionButton({
                x: contentRect.x,
                y: buttonY + 3 * (buttonH + buttonGap),
                w: buttonW,
                h: buttonH,
                text: '⚠️ 重置账号',
                variant: 'danger'
            });
        },
        buttons: []
    });
    
    // 存储模态框信息用于点击检测
    state._settingsModalInfo = modalInfo;
}

/**
 * 绘制开关按钮（绿色渐变，开启时）
 */
function drawToggleButton(options) {
    const { x, y, w, h, text, isOn } = options;
    const cfg = CONFIG.toggle;
    const radius = cfg.radius !== null ? (screenWidth * cfg.radius) : h / 2;
    
    // 所有尺寸基于 screenWidth 的百分比
    const shadowBlur = screenWidth * cfg.shadowBlur;
    const shadowOffsetY = screenWidth * cfg.shadowOffsetY;
    const borderWidth = screenWidth * cfg.borderWidth;
    const fontSize = screenWidth * cfg.fontSize;
    const textShadowBlur = screenWidth * cfg.textShadowBlur;
    
    ctx.save();
    
    // 外发光
    if (isOn) {
        ctx.save();
        ctx.shadowColor = cfg.shadowColor;
        ctx.shadowBlur = shadowBlur;
        ctx.shadowOffsetY = shadowOffsetY;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, radius);
        ctx.fillStyle = cfg.shadowColor.replace('0.3', '0.1');
        ctx.fill();
        ctx.restore();
    }
    
    // 主渐变背景
    const bgGradient = ctx.createLinearGradient(x, y, x, y + h);
    if (isOn) {
        bgGradient.addColorStop(0, cfg.onColorTop);
        bgGradient.addColorStop(1, cfg.onColorBottom);
    } else {
        bgGradient.addColorStop(0, cfg.offColorTop);
        bgGradient.addColorStop(1, cfg.offColorBottom);
    }
    ctx.fillStyle = bgGradient;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    
    // 顶部高光
    const highlight = ctx.createLinearGradient(x, y, x, y + h / 2);
    highlight.addColorStop(0, cfg.highlightStart);
    highlight.addColorStop(1, cfg.highlightEnd);
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    
    // 内侧高光边缘
    ctx.save();
    ctx.strokeStyle = cfg.borderColor;
    ctx.lineWidth = borderWidth;
    ctx.beginPath();
    ctx.roundRect(x + borderWidth / 2, y + borderWidth / 2, w - borderWidth, h - borderWidth, radius);
    ctx.stroke();
    ctx.restore();
    
    // 文字
    ctx.fillStyle = cfg.textColor;
    ctx.font = `${cfg.fontWeight} ${fontSize}px ${cfg.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = cfg.textShadowColor;
    ctx.shadowBlur = textShadowBlur;
    ctx.fillText(text, x + w / 2, y + h / 2);
    
    ctx.restore();
}

/**
 * 绘制主功能按钮
 */
function drawActionButton(options) {
    const { x, y, w, h, text, variant = 'secondary' } = options;
    const cfg = CONFIG.button;
    const radius = screenWidth * cfg.radius;
    
    // 所有尺寸基于 screenWidth 的百分比
    const shadowBlur = screenWidth * cfg.shadowBlur;
    const shadowOffsetY = screenWidth * cfg.shadowOffsetY;
    const borderWidth = screenWidth * cfg.borderWidth;
    const fontSize = screenWidth * cfg.fontSize;
    const textShadowBlur = screenWidth * cfg.textShadowBlur;
    
    ctx.save();
    
    // 外发光
    ctx.save();
    const shadowColor = variant === 'danger' ? cfg.shadowColorDanger : cfg.shadowColorSecondary;
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = shadowBlur;
    ctx.shadowOffsetY = shadowOffsetY;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = shadowColor.replace('0.25', '0.1');
    ctx.fill();
    ctx.restore();
    
    // 主渐变背景
    const bgGradient = ctx.createLinearGradient(x, y, x, y + h);
    if (variant === 'danger') {
        bgGradient.addColorStop(0, cfg.dangerColorTop);
        bgGradient.addColorStop(1, cfg.dangerColorBottom);
    } else {
        bgGradient.addColorStop(0, cfg.secondaryColorTop);
        bgGradient.addColorStop(1, cfg.secondaryColorBottom);
    }
    ctx.fillStyle = bgGradient;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    
    // 顶部高光
    const highlight = ctx.createLinearGradient(x, y, x, y + h / 2);
    highlight.addColorStop(0, cfg.highlightStart);
    highlight.addColorStop(1, cfg.highlightEnd);
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    
    // 底部暗部
    const bottomShadow = ctx.createLinearGradient(x, y + h * cfg.shadowStartY, x, y + h);
    bottomShadow.addColorStop(0, cfg.shadowStart);
    bottomShadow.addColorStop(1, cfg.shadowEnd);
    ctx.fillStyle = bottomShadow;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    
    // 内侧高光边缘
    ctx.save();
    ctx.strokeStyle = cfg.borderColor;
    ctx.lineWidth = borderWidth;
    ctx.beginPath();
    ctx.roundRect(x + borderWidth / 2, y + borderWidth / 2, w - borderWidth, h - borderWidth, radius);
    ctx.stroke();
    ctx.restore();
    
    // 文字
    const textColor = variant === 'danger' ? cfg.dangerTextColor : cfg.secondaryTextColor;
    const textShadowColor = variant === 'danger' ? cfg.textShadowColorDanger : cfg.textShadowColorSecondary;
    ctx.fillStyle = textColor;
    ctx.font = `${cfg.fontWeight} ${fontSize}px ${cfg.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = textShadowColor;
    ctx.shadowBlur = textShadowBlur;
    ctx.fillText(text, x + w / 2, y + h / 2);
    
    ctx.restore();
}

/**
 * 处理设置弹窗点击
 */
function handleSettingsClick(x, y) {
    const modal = state.modal;
    if (!modal || modal.type !== 'settings') return false;
    
    const modalInfo = state._settingsModalInfo;
    if (!modalInfo) {
        console.log('[设置弹窗] modalInfo 不存在');
        return false;
    }
    
    const settings = state.settings || { bgm: true, audio: true };
    const layout = require('../ui_layout.js').getSettingsLayout();
    
    // 调试：输出所有按钮区域
    console.log('[设置弹窗点击检测]', {
        click: { x, y },
        saveExitBtn: layout.saveExitButton,
        resumeBtn: layout.resumeButton,
        resetBtn: layout.resetButton,
        hardResetBtn: layout.hardResetButton
    });
    
    // 关闭按钮
    if (modalInfo.closeButtonRect) {
        const { x: closeX, y: closeY, w: closeW, h: closeH } = modalInfo.closeButtonRect;
        if (x >= closeX && x <= closeX + closeW && y >= closeY && y <= closeY + closeH) {
            console.log('[设置弹窗] 点击关闭按钮');
            AUDIO.play('btn');
            modalManager.close();
            return true;
        }
    }
    
    // 点击遮罩关闭
    if (modalInfo.rect) {
        const { x: modalX, y: modalY, w: modalW, h: modalH } = modalInfo.rect;
        if (x < modalX || x > modalX + modalW || y < modalY || y > modalY + modalH) {
            console.log('[设置弹窗] 点击遮罩');
            AUDIO.play('btn');
            modalManager.close();
            return true;
        }
    }
    
    // 音乐按钮
    if (x >= layout.musicButton.x && x <= layout.musicButton.x + layout.musicButton.w &&
        y >= layout.musicButton.y && y <= layout.musicButton.y + layout.musicButton.h) {
        console.log('[设置弹窗] 点击音乐按钮');
        settings.bgm = !settings.bgm;
        AUDIO.play('btn');
        AUDIO.checkBGM(state);
        saveGame();
        return true;
    }
    
    // 音效按钮
    if (x >= layout.audioButton.x && x <= layout.audioButton.x + layout.audioButton.w &&
        y >= layout.audioButton.y && y <= layout.audioButton.y + layout.audioButton.h) {
        console.log('[设置弹窗] 点击音效按钮');
        settings.audio = !settings.audio;
        AUDIO.play('btn');
        saveGame();
        return true;
    }
    
    // 回到游戏按钮
    if (x >= layout.resumeButton.x && x <= layout.resumeButton.x + layout.resumeButton.w &&
        y >= layout.resumeButton.y && y <= layout.resumeButton.y + layout.resumeButton.h) {
        console.log('[设置弹窗] 点击回到游戏按钮');
        state.scene = 'playing';
        modalManager.close();
        AUDIO.play('btn');
        return true;
    }
    
    // 保存并退出按钮 - 使用扩展的点击区域
    const saveExitBtn = layout.saveExitButton;
    const isInSaveExitX = x >= saveExitBtn.x && x <= saveExitBtn.x + saveExitBtn.w;
    const isInSaveExitY = y >= saveExitBtn.y - 10 && y <= saveExitBtn.y + saveExitBtn.h + 10;
    if (isInSaveExitX && isInSaveExitY) {
        console.log('[设置弹窗] 点击保存并退出按钮！', {
            click: { x, y },
            btn: saveExitBtn,
            isInX: isInSaveExitX,
            isInY: isInSaveExitY
        });
        
        AUDIO.play('btn');
        modalManager.close();
        
        // 先保存游戏
        saveGame();
        
        // 退出逻辑：延迟执行以确保模态框关闭动画完成和保存操作完成
        // 注意：在游戏场景中，保存并退出应该是返回大厅，而不是真正退出小程序
        setTimeout(() => {
            console.log('[设置弹窗] 执行退出逻辑 - 返回大厅');
            
            // 保存并退出：返回大厅屏幕
            state.scene = 'start';
            const { gotoScreen } = require('../screen_router.js');
            if (gotoScreen) {
                gotoScreen('lobby');
            }
            
            // 注意：如果需要真正退出小程序（而不是返回大厅），可以取消下面的注释
            // if (typeof wx !== 'undefined' && wx.exitMiniProgram) {
            //     wx.exitMiniProgram();
            // }
        }, 150); // 增加延迟时间，确保保存操作完成
        
        return true;
    }
    
    // 重置进度按钮
    if (x >= layout.resetButton.x && x <= layout.resetButton.x + layout.resetButton.w &&
        y >= layout.resetButton.y && y <= layout.resetButton.y + layout.resetButton.h) {
        if (typeof wx !== 'undefined' && wx.showModal) {
            wx.showModal({
                title: '确认重置',
                content: '确定要重置游戏进度吗？此操作不可恢复！',
                confirmText: '确定',
                cancelText: '取消',
                success: (res) => {
                    if (res.confirm) {
                        const { resetGame } = require('../logic.js');
                        resetGame();
                        AUDIO.play('btn');
                    }
                }
            });
        } else {
            const { resetGame } = require('../logic.js');
            resetGame();
            AUDIO.play('btn');
        }
        return true;
    }
    
    // 重置账号按钮
    if (x >= layout.hardResetButton.x && x <= layout.hardResetButton.x + layout.hardResetButton.w &&
        y >= layout.hardResetButton.y && y <= layout.hardResetButton.y + layout.hardResetButton.h) {
        if (typeof wx !== 'undefined' && wx.showModal) {
            wx.showModal({
                title: '⚠️ 危险操作',
                content: '确定要重置账号吗？这将删除所有数据，包括账号信息！',
                confirmText: '确定',
                cancelText: '取消',
                confirmColor: '#FF5252',
                success: (res) => {
                    if (res.confirm) {
                        const { hardReset } = require('../logic.js');
                        hardReset();
                        AUDIO.play('btn');
                    }
                }
            });
        } else {
            const { hardReset } = require('../logic.js');
            hardReset();
            AUDIO.play('btn');
        }
        return true;
    }
    
    return false;
}

module.exports = {
    drawSettingsModal,
    handleSettingsClick
};

