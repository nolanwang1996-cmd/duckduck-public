/**
 * 🎭 Modal Manager - 统一弹窗系统 (v2.0)
 * 指令 8.4：统一弹窗管理，禁止散落 show* 状态
 */
const { state } = require('../model.js');

class ModalManager {
    constructor() {
        this.stack = []; // 弹窗栈（同一时间只允许1个）
    }
    
    /**
     * 打开弹窗（别名：open）
     * @param {string} type - 弹窗类型
     * @param {Object} payload - 弹窗数据
     */
    open(type, payload = {}) {
        this.push(type, payload);
    }
    
    /**
     * 打开弹窗（push）
     * @param {string} type - 弹窗类型
     * @param {Object} payload - 弹窗数据
     */
    push(type, payload = {}) {
        // 同一时间只允许1个弹窗
        if (this.stack.length > 0) {
            this.pop();
        }
        
        this.stack.push({ type, payload });
        this._syncToState();
    }
    
    /**
     * 关闭当前弹窗（别名：close）
     */
    close() {
        this.pop();
    }
    
    /**
     * 关闭当前弹窗（pop）
     */
    pop() {
        if (this.stack.length > 0) {
            this.stack.pop();
            this._syncToState();
        }
    }
    
    /**
     * 替换当前弹窗
     * @param {string} type - 弹窗类型
     * @param {Object} payload - 弹窗数据
     */
    replace(type, payload = {}) {
        if (this.stack.length > 0) {
            this.stack[this.stack.length - 1] = { type, payload };
        } else {
            this.push(type, payload);
        }
        this._syncToState();
    }
    
    /**
     * 检查弹窗是否打开
     * @param {string} type - 弹窗类型（可选，不传则检查是否有任何弹窗）
     * @returns {boolean}
     */
    isOpen(type = null) {
        if (type === null) {
            return this.stack.length > 0;
        }
        return this.stack.some(m => m.type === type);
    }
    
    /**
     * 获取当前弹窗
     * @returns {Object|null} { type, payload }
     */
    top() {
        return this.stack.length > 0 ? this.stack[this.stack.length - 1] : null;
    }
    
    /**
     * 清空所有弹窗
     */
    clear() {
        this.stack = [];
        this._syncToState();
    }
    
    /**
     * 同步到 state（只保留 state.modal，禁止散落 show* 状态）
     * @private
     */
    _syncToState() {
        const current = this.top();
        
        // 🟢 [指令8.4] 只保留 state.modal，禁止散落 show* 状态
        // 移除所有旧的 show* 状态（兼容性清理）
        state.showBarn = false;
        state.showSupply = false;
        state.showWarehouse = false;
        state.showQuests = false;
        state.showSettings = false;
        state.showDuckTypeSelect = false;
        state.isPausedByUI = false; // ✅ 关闭弹窗时恢复时间流逝
        state.showPause = false;
        state.showLevelSelect = false;
        state.showLevelUp = false;
        state.showDex = false;
        state.showLeaderboard = false;
        
        // 设置新的 modal 状态
        if (current) {
            state.modal = {
                type: current.type,
                payload: current.payload
            };
        } else {
            state.modal = { type: null, payload: {} };
        }
    }
}

// 单例
const modalManager = new ModalManager();

module.exports = modalManager;
