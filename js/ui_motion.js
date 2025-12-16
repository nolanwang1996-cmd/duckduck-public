/**
 * 🎬 UI Motion - 全局动效规范
 * 统一按钮/弹窗/HUD动画，让整个游戏像一个产品
 */

// 🟢 [任务⑬] 缓动函数
function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}

// 🟢 [任务⑬] 线性插值
function lerp(a, b, t) {
    return a + (b - a) * t;
}

// 🟢 [任务⑬] 轻量弹簧动画
function springLite(current, target, stiffness = 0.15, damping = 0.8) {
    const diff = target - current;
    const velocity = diff * stiffness;
    return current + velocity * damping;
}

// 🟢 [任务⑬] 动画值管理器（按key存储过渡值）
const animValues = {};
const animTargets = {};
const animSpeeds = {};

function animValue(key, target, speed = 0.1) {
    if (!(key in animValues)) {
        animValues[key] = target;
        animTargets[key] = target;
        animSpeeds[key] = speed;
        return target;
    }
    
    animTargets[key] = target;
    animSpeeds[key] = speed;
    
    const current = animValues[key];
    const diff = animTargets[key] - current;
    const step = diff * animSpeeds[key];
    
    if (Math.abs(diff) < 0.01) {
        animValues[key] = animTargets[key];
    } else {
        animValues[key] += step;
    }
    
    return animValues[key];
}

// 🟢 [任务⑬] 按钮按下动画
const buttonPressStates = {};

function getButtonPressScale(buttonId) {
    const key = `btn_press_${buttonId}`;
    const target = buttonPressStates[buttonId] ? 0.98 : 1.0;
    return animValue(key, target, 0.3);
}

function setButtonPress(buttonId, pressed) {
    buttonPressStates[buttonId] = pressed;
}

// 🟢 [任务⑬] 弹窗进入/关闭动画
const modalStates = {};

function getModalTransform(modalId) {
    const key = `modal_${modalId}`;
    const state = modalStates[modalId] || { open: false, progress: 0 };
    
    if (state.open && state.progress < 1) {
        state.progress = Math.min(1, state.progress + 0.05); // 180ms ≈ 0.05 per frame (60fps)
    } else if (!state.open && state.progress > 0) {
        state.progress = Math.max(0, state.progress - 0.07); // 140ms ≈ 0.07 per frame
    }
    
    modalStates[modalId] = state;
    
    const t = easeOutCubic(state.progress);
    return {
        y: state.open ? lerp(40, 0, t) : lerp(0, 20, 1 - t),
        alpha: state.open ? t : 1 - t
    };
}

function setModalOpen(modalId, open) {
    if (!modalStates[modalId]) {
        modalStates[modalId] = { open: false, progress: 0 };
    }
    modalStates[modalId].open = open;
}

// 🟢 [任务⑬] Toast动画
const toastStates = {};

function getToastTransform(toastId) {
    const key = `toast_${toastId}`;
    const state = toastStates[toastId] || { phase: 'in', progress: 0, life: 0 };
    
    state.life++;
    
    // 阶段：in (160ms) -> hold (1.2s) -> out (220ms)
    if (state.phase === 'in') {
        state.progress = Math.min(1, state.progress + 0.1); // 160ms
        if (state.progress >= 1) {
            state.phase = 'hold';
            state.progress = 0;
        }
    } else if (state.phase === 'hold') {
        if (state.life >= 72) { // 1.2s = 72 frames
            state.phase = 'out';
            state.progress = 0;
        }
    } else if (state.phase === 'out') {
        state.progress = Math.min(1, state.progress + 0.09); // 220ms
    }
    
    toastStates[toastId] = state;
    
    if (state.phase === 'in') {
        const t = easeOutCubic(state.progress);
        return { y: lerp(-40, 0, t), alpha: t };
    } else if (state.phase === 'out') {
        const t = state.progress;
        return { y: lerp(0, -20, t), alpha: 1 - t };
    } else {
        return { y: 0, alpha: 1 };
    }
}

function createToast(toastId) {
    toastStates[toastId] = { phase: 'in', progress: 0, life: 0 };
}

function isToastAlive(toastId) {
    const state = toastStates[toastId];
    if (!state) return false;
    return state.phase !== 'out' || state.progress < 1;
}

// 🟢 [任务⑬] HUD数值跳动动画
const hudBounceStates = {};

function getHudBounceScale(hudId) {
    const key = `hud_bounce_${hudId}`;
    const target = hudBounceStates[hudId] ? 1.06 : 1.0;
    const current = animValue(key, target, 0.25);
    
    // 如果接近目标，重置
    if (Math.abs(current - 1.0) < 0.01 && target === 1.0) {
        hudBounceStates[hudId] = false;
    }
    
    return current;
}

function triggerHudBounce(hudId) {
    hudBounceStates[hudId] = true;
    // 120ms后自动重置
    setTimeout(() => {
        hudBounceStates[hudId] = false;
    }, 120);
}

// 🟢 [任务⑬] 更新所有动画（每帧调用）
function updateAnimations() {
    // 按钮按下状态自动重置（如果不再按下）
    // 这里不自动重置，由外部控制
    
    // 清理过期的toast
    for (let id in toastStates) {
        if (!isToastAlive(id)) {
            delete toastStates[id];
        }
    }
}

module.exports = {
    easeOutCubic,
    lerp,
    springLite,
    animValue,
    getButtonPressScale,
    setButtonPress,
    getModalTransform,
    setModalOpen,
    getToastTransform,
    createToast,
    isToastAlive,
    getHudBounceScale,
    triggerHudBounce,
    updateAnimations
};

