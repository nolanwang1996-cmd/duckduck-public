/**
 * 💰 经济系统统一入口 (v1.0)
 * 指令 9.4：所有钱的变化必须走统一入口
 * 
 * 功能：
 * - canAfford(cost): 检查是否买得起
 * - spend(cost, reason): 扣钱（只扣 wallet）
 * - earn(amount, reason, sourcePos?): 加钱（加 wallet + runMoney）
 */

const { state } = require('./model.js');
const { screenWidth, screenHeight } = require('./env.js');

// 🟢 [指令9.4] 经济日志（最近5条）
let moneyLog = [];

// 🎨 [深度UI优化] 实时收支流速追踪
let recentFlow = 0;  // 最近60帧的净收支
let flowHistory = []; // 历史流速记录（用于平滑计算）

/**
 * 检查是否买得起
 * @param {number} cost - 花费
 * @returns {boolean} 是否买得起
 */
function canAfford(cost) {
    if (!Number.isFinite(cost) || cost < 0) {
        console.warn('[Economy] canAfford: 无效的cost', cost);
        return false;
    }
    return state.money >= cost;
}

/**
 * 扣钱（只扣 wallet）
 * @param {number} cost - 花费
 * @param {string} reason - 原因（用于日志）
 * @param {boolean} isLevelExpense - 是否计入本关支出（默认 true）
 * @returns {boolean} 是否成功
 */
function spend(cost, reason = 'unknown', isLevelExpense = true) {
    if (!Number.isFinite(cost) || cost < 0) {
        console.warn('[Economy] spend: 无效的cost', cost, reason);
        return false;
    }
    
    if (!canAfford(cost)) {
        console.warn('[Economy] spend: 余额不足', { cost, balance: state.money, reason });
        moneyLog.push({
            time: Date.now(),
            type: 'spend_failed',
            amount: -cost,
            reason,
            balance: state.money
        });
        if (moneyLog.length > 5) moneyLog.shift();
        return false;
    }
    
    state.money -= cost;
    
    // 🎨 [深度UI优化] 记录支出到流速
    recentFlow -= cost;
    
    // 🟢 [净利润统计] 如果是本关支出，计入 runExpense
    if (isLevelExpense && state.runExpense !== undefined) {
        state.runExpense = (state.runExpense || 0) + cost;
    }
    
    // ✅ [战术统计系统] 支出归因到当前战术
    if (isLevelExpense && state.tacticStats && state.tacticStats.selected) {
        const tid = state.tacticStats.selected;
        if (state.tacticStats.used[tid]) {
            state.tacticStats.used[tid].expense += cost;
        }
    }
    
    // 记录日志
    moneyLog.push({
        time: Date.now(),
        type: 'spend',
        amount: -cost,
        reason,
        balance: state.money
    });
    if (moneyLog.length > 5) moneyLog.shift();
    
    console.log(`[Economy] spend: -${cost.toFixed(2)} (${reason}), 余额: ${state.money.toFixed(2)}`);
    return true;
}

/**
 * 加钱（加 wallet；并同步加 runMoney（如果是关卡收益类））
 * @param {number} amount - 金额
 * @param {string} reason - 原因（用于日志）
 * @param {Object} sourcePos - 可选，来源位置 {x, y}（用于动画）
 * @param {boolean} isLevelIncome - 是否是关卡收益（需要同步到 runMoney）
 */
function earn(amount, reason = 'unknown', sourcePos = null, isLevelIncome = false) {
    if (!Number.isFinite(amount) || amount < 0) {
        console.warn('[Economy] earn: 无效的amount', amount, reason);
        return;
    }
    
    state.money += amount;
    
    // 🎨 [深度UI优化] 记录收入到流速
    recentFlow += amount;
    
    // 🟢 [净利润统计] 如果是关卡收益，计入 runIncome（并兼容旧字段 runMoney）
    if (isLevelIncome) {
        state.runIncome = (state.runIncome || 0) + amount;
        // 兼容旧字段（如果别处还在用）
        if (state.runMoney !== undefined) {
            state.runMoney = state.runIncome;
        }
    }
    
    // ✅ [战术统计系统] 收入归因到当前战术
    if (isLevelIncome && state.tacticStats && state.tacticStats.selected) {
        const tid = state.tacticStats.selected;
        if (state.tacticStats.used[tid]) {
            state.tacticStats.used[tid].income += amount;
        }
    }
    
    // 记录日志
    moneyLog.push({
        time: Date.now(),
        type: 'earn',
        amount,
        reason,
        balance: state.money,
        sourcePos
    });
    if (moneyLog.length > 5) moneyLog.shift();
    
    // 🟢 禁用打捞相关的日志输出（避免刷屏）
    const silentReasons = ['harvest_duckweed', 'harvest_overflow', 'harvest_bot'];
    if (!silentReasons.includes(reason)) {
        console.log(`[Economy] earn: +${amount.toFixed(2)} (${reason}), 余额: ${state.money.toFixed(2)}`);
    }
}

/**
 * 获取最近的经济日志（用于 debugHUD）
 * @returns {Array} 最近5条日志
 */
function getMoneyLog() {
    return moneyLog.slice();
}

/**
 * 清空日志
 */
function clearMoneyLog() {
    moneyLog = [];
}

/**
 * 🎨 [深度UI优化] 更新流速（每秒调用一次，60帧）
 * 平滑计算每秒净收支
 */
function updateCashFlow() {
    // 记录当前帧的流速
    flowHistory.push(recentFlow);
    if (flowHistory.length > 60) {
        flowHistory.shift();
    }
    
    // 计算平滑的每秒净收支（最近60帧的平均值）
    const avgFlow = flowHistory.reduce((sum, val) => sum + val, 0) / flowHistory.length;
    
    // 衰减 recentFlow（用于下一帧）
    recentFlow *= 0.9;
    
    return avgFlow;
}

/**
 * 🎨 [深度UI优化] 获取当前流速（每秒净收支）
 */
function getCashFlow() {
    if (flowHistory.length === 0) return 0;
    const avgFlow = flowHistory.reduce((sum, val) => sum + val, 0) / flowHistory.length;
    return avgFlow;
}

module.exports = {
    canAfford,
    spend,
    earn,
    getMoneyLog,
    clearMoneyLog,
    updateCashFlow,
    getCashFlow
};


