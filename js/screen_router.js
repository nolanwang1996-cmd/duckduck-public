/**
 * 🎮 Screen Router (v1.0)
 * 统一管理屏幕切换，防止状态残留和重复跳转
 */
const { state } = require('./model.js');
const { saveProgress } = require('./logic.js');
const modalManager = require('./ui/modal_manager.js'); // 🟢 [指令8.4] 使用新的 ModalManager

// 允许的屏幕类型
const VALID_SCREENS = ['lobby', 'game', 'collection'];

// 当前正在切换的标志（防止重复跳转）
let isNavigating = false;

/**
 * 清理临时 UI 状态
 * 确保切换屏幕时不会留下残留状态
 */
function cleanupUIState() {
    // 关闭所有弹窗
    modalManager.clear();

    // 🟢 [稳定性] 切屏时销毁登录按钮，避免微信底层 view parent not found 引发崩溃
    try {
        const { destroyLoginButton } = require('./logic.js');
        destroyLoginButton();
    } catch (e) {
        // ignore
    }
    
    // 清理所有 show* 标志
    state.showPause = false;
    state.showLevelUp = false;
    state.showStory = false;
    state.showWarehouse = false;
    state.showLivestock = false;
    state.showBag = false;
    state.showDogMenu = false;
    state.showBarn = false;
    state.showDuckTypeSelect = false;
    state.showSupply = false;
    state.showResearch = false;
    state.showDebug = false;
    state.showDex = false;
    state.showQuests = false;
    state.showLeaderboard = false;
    state.showPasteCode = false;
    
    // ✅ [修复卡死] 清理 shopUI 状态，防止在 lobby screen 中意外触发
    if (state.shopUI) {
        state.shopUI.open = false;
        state.shopUI.step = 'tactics';
        state.shopUI.selectedTacticId = null;
        state.shopUI.selectedDuckId = null;
    }
    
    // 清理场景相关状态
    // 注意：不重置 state.scene，因为 game screen 需要它
    // 但可以清理一些临时状态
    state.selectedShopItem = null;
    state.selectedBagId = null;
    
    // 🟢 [修复视图错误] 清理通知和浮动文本，避免在屏幕切换后尝试更新已销毁的视图
    state.notifications = [];
    state.floatTexts = [];
    
    // 🟢 [修复视图错误] 清理粒子系统，避免在屏幕切换后继续更新
    if (state.particles) {
        state.particles = [];
    }
}

/**
 * 跳转到指定屏幕
 * @param {string} name - 屏幕名称：'lobby' | 'game' | 'collection'
 * @param {object} payload - 可选参数，传递给目标屏幕
 * @returns {boolean} 是否成功跳转
 */
function gotoScreen(name, payload = {}) {
    // 🧪 [自动化测试] 记录屏幕切换
    try {
        const { createCheckpoint, logError } = require('./test_automation.js');
        createCheckpoint(`gotoScreen_${name}`);
    } catch (e) {
        // 忽略测试系统错误
    }
    
    // 🧭 调试：任何跳回大厅都打印堆栈（用于定位"玩着玩着回大厅"）
    if (name === 'lobby') {
        console.warn('[gotoScreen] -> lobby payload=', payload, 'scene=', state.scene, 'screen=', state.screen);
        // 🟢 [修复] 微信小程序不支持 console.trace，使用 Error().stack 替代
        try {
            const stack = new Error().stack;
            if (stack) {
                console.warn('[gotoScreen] STACK TRACE:', stack);
            }
        } catch (e) {
            // 如果获取堆栈失败，忽略
        }
    }

    // ✅ 防误触：正在游玩时，除非明确 force，否则禁止直接回大厅
    if (name === 'lobby' && state.screen === 'game' && state.scene === 'playing' && !payload.force) {
        console.warn('[gotoScreen] blocked lobby during playing (need payload.force=true)');
        return false;
    }

    // 验证屏幕名称
    if (!VALID_SCREENS.includes(name)) {
        console.error(`[Screen Router] 无效的屏幕名称: ${name}`);
        return false;
    }
    
    // 防止重复跳转
    if (isNavigating) {
        console.warn(`[Screen Router] 正在切换中，忽略重复跳转: ${name}`);
        return false;
    }
    
    // 如果已经是目标屏幕，且没有 payload，则跳过
    if (state.screen === name && Object.keys(payload).length === 0) {
        console.log(`[Screen Router] 已在目标屏幕: ${name}`);
        return false;
    }
    
    isNavigating = true;
    
    try {
        // 1. 保存进度（如果从游戏屏幕离开）
        if (state.screen === 'game' && name !== 'game') {
            saveProgress();
        }
        
        // 2. 清理临时 UI 状态
        cleanupUIState();
        
        // 3. 切换到新屏幕
        const previousScreen = state.screen;
        state.screen = name;
        
        // 4. 根据目标屏幕执行特定初始化
        switch (name) {
            case 'lobby':
                // 大厅不需要特殊初始化，但可以重置一些状态
                if (previousScreen === 'game') {
                    // 从游戏返回大厅时，保持关卡进度，不重置
                    // state.scene 保持原样，以便继续游戏时恢复
                }
                break;
                
            case 'game':
                // 游戏屏幕初始化
                // 如果 payload 中有 levelIndex，可以在这里处理
                if (payload.levelIndex !== undefined) {
                    // 关卡切换逻辑在 enterLevel 中处理
                }
                // 确保 scene 是有效的
                if (!state.scene || state.scene === 'start') {
                    state.scene = 'playing';
                }
                break;
                
            case 'collection':
                // 图鉴屏幕初始化
                // 可以在这里加载图鉴数据
                break;
        }
        
        console.log(`[Screen Router] 屏幕切换: ${previousScreen} -> ${name}`, payload);
        
        return true;
    } catch (error) {
        console.error(`[Screen Router] 切换屏幕失败:`, error);
        return false;
    } finally {
        // 延迟重置导航标志，确保状态更新完成
        setTimeout(() => {
            isNavigating = false;
        }, 0);
    }
}

/**
 * 获取当前屏幕
 * @returns {string} 当前屏幕名称
 */
function getCurrentScreen() {
    return state.screen || 'lobby';
}

/**
 * 检查是否在指定屏幕
 * @param {string} name - 屏幕名称
 * @returns {boolean}
 */
function isScreen(name) {
    return state.screen === name;
}

module.exports = {
    gotoScreen,
    getCurrentScreen,
    isScreen,
    VALID_SCREENS
};
