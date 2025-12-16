/**
 * 🎭 Modal Manager - 弹窗系统重构
 * 统一弹窗生命周期：打开、遮罩、点击外部关闭、层级互斥、返回键处理
 */
const { state } = require('./model.js');

class ModalManager {
    constructor() {
        this.stack = []; // 弹窗栈（同一时间只允许1个）
    }
    
    /**
     * 打开弹窗
     * @param {string} type - 弹窗类型: 'barn' | 'shop' | 'warehouse' | 'quests' | 'settings' | 'levelSelect' | 'pause'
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
     * 关闭当前弹窗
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
     * 同步到 state（兼容旧代码）
     * @private
     */
    _syncToState() {
        const current = this.top();
        
        // 移除旧的 scattered show* 状态
        state.showBarn = false;
        state.showSupply = false;
        state.showWarehouse = false;
        state.showQuests = false;
        state.showSettings = false;
        state.showDuckTypeSelect = false;
        state.showPause = false;
        state.showLevelSelect = false;
        
        // 设置新的 modal 状态
        if (current) {
            state.modal = {
                type: current.type,
                payload: current.payload
            };
            
            // 兼容旧代码：设置对应的 show* 状态
            switch (current.type) {
                case 'barn':
                    state.showBarn = true;
                    state.barnPage = current.payload.page || 0;
                    break;
                case 'shop':
                case 'supply':
                    state.showSupply = true;
                    state.supplyTab = current.payload.tab || 'shop';
                    break;
                case 'warehouse':
                    state.showWarehouse = true;
                    break;
                case 'quests':
                    state.showQuests = true;
                    break;
                case 'settings':
                    state.showSettings = true;
                    break;
                case 'duckTypeSelect':
                    state.showDuckTypeSelect = true;
                    break;
                case 'pause':
                    state.showPause = true;
                    break;
                case 'levelSelect':
                    state.showLevelSelect = true;
                    break;
                case 'levelWin':
                    state.showLevelUp = true;
                    state.isLevelClear = true;
                    break;
            }
        } else {
            state.modal = { type: null, payload: {} };
        }
    }
}

// 单例
const modalManager = new ModalManager();

module.exports = modalManager;

