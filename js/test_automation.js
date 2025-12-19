/**
 * 🧪 自动化测试系统
 * 用于复现和修复崩溃问题
 */

const { state } = require('./model.js');
const { CONF } = require('./config.js');

// 测试配置
const TEST_CONFIG = {
    enabled: false,  // 设置为 true 启用自动化测试
    autoPlay: false,  // 自动游戏
    crashDetection: true,  // 崩溃检测
    stateCheckpoints: true,  // 状态检查点
    logErrors: true,  // 错误日志
    maxFrames: 10000,  // 最大测试帧数
    checkInterval: 60,  // 每60帧检查一次
    autoRecover: true,  // 自动恢复
};

// 测试状态
let testState = {
    frameCount: 0,
    crashCount: 0,
    lastCheckpoint: null,
    errorLog: [],
    stateHistory: [],
    crashHistory: [],
};

/**
 * 创建状态检查点
 */
function createCheckpoint(name) {
    if (!TEST_CONFIG.stateCheckpoints) return;
    
    const checkpoint = {
        name,
        frame: state.frameCount || 0,
        timestamp: Date.now(),
        state: {
            screen: state.screen,
            scene: state.scene,
            levelIndex: state.levelIndex,
            money: state.money,
            ducksCount: state.ducks ? state.ducks.length : 0,
            plantsCount: state.plants ? state.plants.length : 0,
            levelConfig: state.levelConfig ? {
                id: state.levelConfig.id,
                economy: state.levelConfig.economy
            } : null
        }
    };
    
    testState.lastCheckpoint = checkpoint;
    testState.stateHistory.push(checkpoint);
    
    // 只保留最近100个检查点
    if (testState.stateHistory.length > 100) {
        testState.stateHistory.shift();
    }
    
    console.log(`[测试检查点] ${name}: frame=${checkpoint.frame}, screen=${checkpoint.state.screen}, scene=${checkpoint.state.scene}`);
}

/**
 * 检测崩溃
 */
function detectCrash() {
    if (!TEST_CONFIG.crashDetection) return false;
    
    // 检测异常状态
    const issues = [];
    
    // 1. 检查 screen 和 scene 不匹配
    if (state.scene === 'playing' && state.screen !== 'game') {
        issues.push(`状态不匹配: scene=playing 但 screen=${state.screen}`);
    }
    
    // 2. 检查 money 异常
    if (state.money !== undefined && (isNaN(state.money) || !isFinite(state.money))) {
        issues.push(`money 异常: ${state.money}`);
    }
    
    // 3. 检查数组异常
    if (state.ducks && !Array.isArray(state.ducks)) {
        issues.push(`ducks 不是数组: ${typeof state.ducks}`);
    }
    if (state.plants && !Array.isArray(state.plants)) {
        issues.push(`plants 不是数组: ${typeof state.plants}`);
    }
    
    // 4. 检查 levelConfig 缺失
    if (state.scene === 'playing' && !state.levelConfig) {
        issues.push(`游戏进行中但 levelConfig 不存在`);
    }
    
    // 5. 检查意外的屏幕切换
    if (testState.lastCheckpoint) {
        const lastScreen = testState.lastCheckpoint.state.screen;
        const lastScene = testState.lastCheckpoint.state.scene;
        if (lastScreen === 'game' && lastScene === 'playing' && 
            (state.screen !== 'game' || state.scene !== 'playing')) {
            issues.push(`意外的屏幕切换: ${lastScreen}/${lastScene} -> ${state.screen}/${state.scene}`);
        }
    }
    
    if (issues.length > 0) {
        const crashInfo = {
            frame: state.frameCount || 0,
            timestamp: Date.now(),
            issues,
            state: {
                screen: state.screen,
                scene: state.scene,
                levelIndex: state.levelIndex,
                money: state.money,
                levelConfig: state.levelConfig ? {
                    id: state.levelConfig.id,
                    hasEconomy: !!state.levelConfig.economy
                } : null
            },
            lastCheckpoint: testState.lastCheckpoint
        };
        
        testState.crashCount++;
        testState.crashHistory.push(crashInfo);
        
        console.error(`[崩溃检测] 检测到 ${issues.length} 个问题:`, issues);
        console.error(`[崩溃检测] 崩溃信息:`, crashInfo);
        
        // 只保留最近50个崩溃记录
        if (testState.crashHistory.length > 50) {
            testState.crashHistory.shift();
        }
        
        return true;
    }
    
    return false;
}

/**
 * 自动恢复
 */
function autoRecover() {
    if (!TEST_CONFIG.autoRecover) return false;
    
    // 尝试恢复状态
    if (testState.lastCheckpoint) {
        const checkpoint = testState.lastCheckpoint;
        
        // 如果 screen 和 scene 不匹配，尝试修复
        if (state.scene === 'playing' && state.screen !== 'game') {
            console.warn(`[自动恢复] 修复 screen: ${state.screen} -> game`);
            state.screen = 'game';
            return true;
        }
        
        // 如果 scene 异常，尝试修复
        if (state.screen === 'game' && state.scene !== 'playing' && checkpoint.state.scene === 'playing') {
            console.warn(`[自动恢复] 修复 scene: ${state.scene} -> playing`);
            state.scene = 'playing';
            return true;
        }
        
        // 如果 levelConfig 缺失，尝试重新加载
        if (state.scene === 'playing' && !state.levelConfig && checkpoint.state.levelConfig) {
            console.warn(`[自动恢复] 尝试恢复 levelConfig`);
            const { getLevelsFresh } = require('./levels_config.js');
            const { applyLevelConfig } = require('./logic.js');
            const levels = getLevelsFresh();
            if (levels && levels[state.levelIndex]) {
                applyLevelConfig(levels[state.levelIndex]);
                return true;
            }
        }
    }
    
    return false;
}

/**
 * 记录错误
 */
function logError(error, context) {
    if (!TEST_CONFIG.logErrors) return;
    
    const errorInfo = {
        frame: state.frameCount || 0,
        timestamp: Date.now(),
        error: error.message || String(error),
        stack: error.stack,
        context,
        state: {
            screen: state.screen,
            scene: state.scene,
            levelIndex: state.levelIndex
        }
    };
    
    testState.errorLog.push(errorInfo);
    
    // 只保留最近200个错误
    if (testState.errorLog.length > 200) {
        testState.errorLog.shift();
    }
    
    console.error(`[错误日志] ${context}:`, errorInfo);
}

/**
 * 测试主循环
 */
function testLoop() {
    if (!TEST_CONFIG.enabled) return;
    
    testState.frameCount++;
    
    // 定期检查
    if (testState.frameCount % TEST_CONFIG.checkInterval === 0) {
        // 创建检查点
        createCheckpoint(`frame_${testState.frameCount}`);
        
        // 检测崩溃
        if (detectCrash()) {
            // 尝试自动恢复
            if (autoRecover()) {
                console.log(`[自动恢复] 已尝试恢复，继续测试`);
            } else {
                console.error(`[崩溃] 无法自动恢复，停止测试`);
                TEST_CONFIG.enabled = false;
                return;
            }
        }
    }
    
    // 检查是否超过最大帧数
    if (testState.frameCount >= TEST_CONFIG.maxFrames) {
        console.log(`[测试完成] 达到最大帧数 ${TEST_CONFIG.maxFrames}`);
        TEST_CONFIG.enabled = false;
    }
}

/**
 * 生成测试报告
 */
function generateTestReport() {
    const report = {
        totalFrames: testState.frameCount,
        crashCount: testState.crashCount,
        errorCount: testState.errorLog.length,
        crashes: testState.crashHistory.slice(-10),  // 最近10个崩溃
        errors: testState.errorLog.slice(-20),  // 最近20个错误
        checkpoints: testState.stateHistory.slice(-20)  // 最近20个检查点
    };
    
    console.log(`[测试报告]`, report);
    return report;
}

/**
 * 重置测试状态
 */
function resetTest() {
    testState = {
        frameCount: 0,
        crashCount: 0,
        lastCheckpoint: null,
        errorLog: [],
        stateHistory: [],
        crashHistory: [],
    };
    console.log(`[测试] 已重置测试状态`);
}

/**
 * 包装函数调用，捕获错误
 */
function wrapFunction(func, name) {
    return function(...args) {
        try {
            return func.apply(this, args);
        } catch (error) {
            logError(error, name);
            throw error;
        }
    };
}

/**
 * 启用测试模式
 */
function enableTestMode(config = {}) {
    Object.assign(TEST_CONFIG, config);
    TEST_CONFIG.enabled = true;
    resetTest();
    console.log(`[测试] 已启用测试模式`, TEST_CONFIG);
}

/**
 * 禁用测试模式
 */
function disableTestMode() {
    TEST_CONFIG.enabled = false;
    const report = generateTestReport();
    console.log(`[测试] 已禁用测试模式`, report);
}

module.exports = {
    testLoop,
    createCheckpoint,
    detectCrash,
    autoRecover,
    logError,
    generateTestReport,
    resetTest,
    enableTestMode,
    disableTestMode,
    TEST_CONFIG,
    testState
};

