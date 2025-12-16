/**
 * 🎨 UI Design System - 全局UI主题常量
 * 统一按钮/面板/字体/阴影，彻底解决"全局UI不统一"
 */

// ===== 颜色系统 =====
const UI_COLORS = {
    // 背景色
    uiBg: 'rgba(0,0,0,0.55)',           // 遮罩背景
    uiPanel: 'rgba(255,255,255,0.18)',   // 面板背景（玻璃效果）
    uiPanelDark: 'rgba(0,0,0,0.28)',    // 面板暗部
    
    // 边框和描边
    uiStroke: 'rgba(255,255,255,0.18)',  // 边框
    uiStrokeDark: 'rgba(0,0,0,0.16)',   // 暗边框
    
    // 文字
    uiText: '#FFFFFF',                   // 主文字
    uiTextMuted: 'rgba(255,255,255,0.78)', // 次要文字
    uiTextDark: 'rgba(0,0,0,0.30)',     // 深色文字（用于描边）
    
    // 强调色
    uiAccent: '#4CAF50',                 // 强调色（绿色）
    uiAccentLight: '#81C784',            // 浅强调色
    uiDanger: '#E53935',                 // 危险色（红色）
    uiWarning: '#FF9800',                // 警告色（橙色）
    uiInfo: '#2196F3',                   // 信息色（蓝色）
    
    // 按钮颜色（主按钮）
    btnPrimary: {
        gradTop: '#7FCFA3',
        gradMid: '#4FAF7A',
        gradBot: '#3A8F63',
        stroke: '#2E7D32',
        highlight: 'rgba(255,255,255,0.26)',
        shadow: 'rgba(0,0,0,0.18)',
        text: '#F3F0E6'
    },
    // 按钮颜色（次按钮）
    btnSecondary: {
        gradTop: '#B98A52',
        gradMid: '#8F6136',
        gradBot: '#6E4A28',
        stroke: '#5D4037',
        highlight: 'rgba(255,255,255,0.20)',
        shadow: 'rgba(0,0,0,0.18)',
        text: '#F3F0E6'
    },
    // 按钮颜色（危险按钮）
    btnDanger: {
        gradTop: '#EF5350',
        gradMid: '#E53935',
        gradBot: '#C62828',
        stroke: '#B71C1C',
        highlight: 'rgba(255,255,255,0.30)',
        shadow: 'rgba(0,0,0,0.18)',
        text: '#FFFFFF'
    },
    // 按钮颜色（禁用）
    btnDisabled: {
        gradTop: '#BDBDBD',
        gradMid: '#9E9E9E',
        gradBot: '#757575',
        stroke: '#616161',
        highlight: 'rgba(255,255,255,0.20)',
        shadow: 'rgba(0,0,0,0.18)',
        text: 'rgba(255,255,255,0.60)'
    }
};

// ===== 圆角系统 =====
const UI_RADIUS = {
    R_PANEL: 22,    // 面板圆角
    R_BTN: 28,      // 按钮圆角
    R_BADGE: 16,    // 徽章圆角
    R_ICON: 12      // 图标按钮圆角
};

// ===== 阴影系统 =====
const UI_SHADOWS = {
    // 软阴影（用于面板、卡片）
    shadowSoft: {
        color: 'rgba(0,0,0,0.22)',
        offsetX: 3,
        offsetY: 6,
        blur: 12
    },
    // 重阴影（用于按钮、重要元素）
    shadowHeavy: {
        color: 'rgba(0,0,0,0.30)',
        offsetX: 2,
        offsetY: 4,
        blur: 8
    }
};

// ===== 字体系统 =====
const UI_FONTS = {
    fontTitle: 26,      // 标题字体
    fontBody: 20,       // 正文字体
    fontSmall: 16,      // 小字体
    fontTiny: 14        // 极小字体
};

// ===== 导出 =====
module.exports = {
    UI_COLORS,
    UI_RADIUS,
    UI_SHADOWS,
    UI_FONTS
};

