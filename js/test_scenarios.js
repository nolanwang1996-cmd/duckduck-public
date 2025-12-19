/**
 * 🧪 测试场景
 * 用于自动化测试各种游戏场景
 */

const { state } = require('./model.js');
const { enterLevel, buyDuck, saveGame, loadSave } = require('./logic.js');
const { gotoScreen } = require('./screen_router.js');
const { createCheckpoint, logError } = require('./test_automation.js');

/**
 * 场景1: 正常游戏流程
 */
async function scenarioNormalGame() {
    console.log('[测试场景] 开始场景1: 正常游戏流程');
    createCheckpoint('scenario1_start');
    
    try {
        // 1. 进入第一关
        enterLevel(0, false);
        gotoScreen('game');
        createCheckpoint('scenario1_level1');
        
        // 2. 等待几秒
        await sleep(3000);
        
        // 3. 购买一只鸭子
        buyDuck('normal');
        createCheckpoint('scenario1_buy_duck');
        
        // 4. 保存进度
        saveGame();
        createCheckpoint('scenario1_save');
        
        // 5. 模拟退出并重新进入
        gotoScreen('lobby');
        await sleep(1000);
        loadSave();
        enterLevel(0, true);
        gotoScreen('game');
        createCheckpoint('scenario1_resume');
        
        console.log('[测试场景] 场景1完成');
        return true;
    } catch (error) {
        logError(error, 'scenario1');
        return false;
    }
}

/**
 * 场景2: 快速切换关卡
 */
async function scenarioQuickLevelSwitch() {
    console.log('[测试场景] 开始场景2: 快速切换关卡');
    createCheckpoint('scenario2_start');
    
    try {
        for (let i = 0; i < 5; i++) {
            enterLevel(i, false);
            gotoScreen('game');
            createCheckpoint(`scenario2_level${i}`);
            await sleep(1000);
        }
        
        console.log('[测试场景] 场景2完成');
        return true;
    } catch (error) {
        logError(error, 'scenario2');
        return false;
    }
}

/**
 * 场景3: 大量购买鸭子
 */
async function scenarioMassBuyDucks() {
    console.log('[测试场景] 开始场景3: 大量购买鸭子');
    createCheckpoint('scenario3_start');
    
    try {
        enterLevel(0, false);
        gotoScreen('game');
        
        // 给足够的钱
        state.money = 1000;
        
        // 快速购买多只鸭子
        for (let i = 0; i < 20; i++) {
            buyDuck('normal');
            if (i % 5 === 0) {
                createCheckpoint(`scenario3_buy_${i}`);
            }
            await sleep(100);
        }
        
        console.log('[测试场景] 场景3完成');
        return true;
    } catch (error) {
        logError(error, 'scenario3');
        return false;
    }
}

/**
 * 场景4: 保存并恢复
 */
async function scenarioSaveAndRestore() {
    console.log('[测试场景] 开始场景4: 保存并恢复');
    createCheckpoint('scenario4_start');
    
    try {
        // 1. 进入游戏并修改状态
        enterLevel(0, false);
        gotoScreen('game');
        state.money = 100;
        buyDuck('normal');
        createCheckpoint('scenario4_before_save');
        
        // 2. 保存
        saveGame();
        createCheckpoint('scenario4_saved');
        
        // 3. 修改状态
        state.money = 200;
        createCheckpoint('scenario4_modified');
        
        // 4. 恢复
        loadSave();
        createCheckpoint('scenario4_restored');
        
        // 5. 验证恢复
        if (state.money !== 100) {
            throw new Error(`恢复失败: 期望 money=100, 实际=${state.money}`);
        }
        
        console.log('[测试场景] 场景4完成');
        return true;
    } catch (error) {
        logError(error, 'scenario4');
        return false;
    }
}

/**
 * 场景5: 屏幕切换压力测试
 */
async function scenarioScreenSwitchStress() {
    console.log('[测试场景] 开始场景5: 屏幕切换压力测试');
    createCheckpoint('scenario5_start');
    
    try {
        // 快速切换屏幕
        for (let i = 0; i < 20; i++) {
            gotoScreen('game');
            await sleep(50);
            gotoScreen('lobby');
            await sleep(50);
            if (i % 5 === 0) {
                createCheckpoint(`scenario5_switch_${i}`);
            }
        }
        
        console.log('[测试场景] 场景5完成');
        return true;
    } catch (error) {
        logError(error, 'scenario5');
        return false;
    }
}

/**
 * 运行所有测试场景
 */
async function runAllScenarios() {
    console.log('[测试] 开始运行所有测试场景');
    
    const results = {
        scenario1: false,
        scenario2: false,
        scenario3: false,
        scenario4: false,
        scenario5: false
    };
    
    try {
        results.scenario1 = await scenarioNormalGame();
        await sleep(2000);
        
        results.scenario2 = await scenarioQuickLevelSwitch();
        await sleep(2000);
        
        results.scenario3 = await scenarioMassBuyDucks();
        await sleep(2000);
        
        results.scenario4 = await scenarioSaveAndRestore();
        await sleep(2000);
        
        results.scenario5 = await scenarioScreenSwitchStress();
        
        console.log('[测试] 所有场景完成', results);
        return results;
    } catch (error) {
        logError(error, 'runAllScenarios');
        return results;
    }
}

/**
 * 工具函数：延迟（兼容微信小程序）
 */
function sleep(ms) {
    return new Promise(resolve => {
        if (typeof setTimeout !== 'undefined') {
            setTimeout(resolve, ms);
        } else {
            // 微信小程序环境，使用 requestAnimationFrame 模拟
            let start = Date.now();
            function check() {
                if (Date.now() - start >= ms) {
                    resolve();
                } else {
                    requestAnimationFrame(check);
                }
            }
            requestAnimationFrame(check);
        }
    });
}

module.exports = {
    scenarioNormalGame,
    scenarioQuickLevelSwitch,
    scenarioMassBuyDucks,
    scenarioSaveAndRestore,
    scenarioScreenSwitchStress,
    runAllScenarios
};

