/**
 * ⚙️ 设置弹窗样式配置
 * 所有尺寸基于屏幕宽度 screenWidth 的百分比
 */

module.exports = {
    // ===== 弹窗整体尺寸 =====
    modal: {
        width: 0.88,        // 🟢 更新：宽度比例（screenWidth * 0.88）
        height: 1.1758,     // 🟢 更新：高度比例（screenWidth * 1.1758）
        minMarginX: 0.0447, // 🟢 更新：左右边距最小值（screenWidth * 0.0447）
        minMarginY: 0.08,   // 上下边距最小值（screenWidth * 0.08）
    },

    // ===== 标题区域 =====
    title: {
        fontSize: 0.07,       // 🟢 更新：标题字号（screenWidth * 0.07）
        iconOffsetX: 0.1825,  // 🟢 更新：图标X偏移
        iconOffsetY: -0.0526, // 🟢 更新：图标Y偏移（负值表示在标题区域）
        iconGlowRadius: 0.0689, // 🟢 更新：光环半径
        iconOuterRadius: 0.053,// 外圆半径
        iconInnerRadius: 0.04,// 内圆半径
    },

    // ===== 内容区域间距 =====
    content: {
        startY: 0.05,        // 🟢 更新：内容区域顶部间距（screenWidth * 0.05）
    },

    // ===== 开关按钮（音乐/音效） =====
    toggle: {
        height: 0.14,        // 🟢 更新：开关按钮高度
        gap: 0.0448,            // 两个开关之间的间距
        fontSize: 0.05,      // 🟢 更新：字体大小
        fontWeight: 'bold',
        fontFamily: 'Arial',
        radius: null,      // 圆角（null表示自动计算为 height / 2）
        
        // 阴影（百分比：像素值 / screenWidth(375)）
        shadowBlur: 0.016,      // 6 / 375
        shadowOffsetY: 0.008,   // 3 / 375
        shadowColor: 'rgba(76, 175, 80, 0.3)',
        
        // 边框
        borderWidth: 0.002,     // 0.75 / 375
        borderColor: 'rgba(255, 255, 255, 0.6)',
        
        // 文字阴影
        textShadowBlur: 0.00267, // 1 / 375
        textShadowColor: 'rgba(0, 0, 0, 0.3)',
        
        // 颜色（开启时）
        onColorTop: '#66BB6A',
        onColorBottom: '#4CAF50',
        
        // 颜色（关闭时）
        offColorTop: '#E0E0E0',
        offColorBottom: '#BDBDBD',
        
        // 文字颜色
        textColor: '#FFFFFF',
        
        // 高光
        highlightStart: 'rgba(255, 255, 255, 0.4)',
        highlightEnd: 'rgba(255, 255, 255, 0)',
    },

    // ===== 主功能按钮 =====
    button: {
        height: 0.14,        // 🟢 更新：按钮高度
        gap: 0.03,           // 🟢 更新：按钮之间的垂直间距
        radius: 0.03,        // 🟢 更新：按钮圆角半径
        fontSize: 0.05,      // 🟢 更新：字体大小
        fontWeight: 'bold',
        fontFamily: 'Arial',
        
        // 阴影（百分比：像素值 / screenWidth(375)）
        shadowBlur: 0.016,      // 6 / 375
        shadowOffsetY: 0.008,   // 3 / 375
        shadowColorSecondary: 'rgba(41, 182, 246, 0.25)',  // 水蓝色按钮阴影
        shadowColorDanger: 'rgba(255, 193, 7, 0.25)',      // 金黄色按钮阴影
        
        // 边框
        borderWidth: 0.00267,   // 1 / 375
        borderColor: 'rgba(255, 255, 255, 0.3)',
        
        // 文字阴影
        textShadowBlur: 0.00267, // 1 / 375
        textShadowColorSecondary: 'rgba(0, 0, 0, 0.3)',    // 水蓝色按钮文字阴影
        textShadowColorDanger: 'rgba(255, 255, 255, 0.5)', // 金黄色按钮文字阴影
        
        // 水蓝色按钮颜色
        secondaryColorTop: '#4FC3F7',
        secondaryColorBottom: '#0288D1',
        secondaryTextColor: '#FFFFFF',
        
        // 金黄色按钮颜色
        dangerColorTop: '#FFD54F',
        dangerColorBottom: '#FFB300',
        dangerTextColor: '#3E2723',
        
        // 高光
        highlightStart: 'rgba(255, 255, 255, 0.5)',
        highlightEnd: 'rgba(255, 255, 255, 0)',
        
        // 底部暗部
        shadowStart: 'rgba(0, 0, 0, 0)',
        shadowEnd: 'rgba(0, 0, 0, 0.15)',
        shadowStartY: 0.7,  // 暗部起始位置（按钮高度的70%）
    },

    // ===== 布局参数（用于点击检测） =====
    layout: {
        padding: 16,        // 弹窗内边距
        toggleGap: 9,      // 开关按钮间距（布局用）
        toggleHeight: 28,  // 开关按钮高度（布局用）
        toggleY: 75,       // 开关按钮Y位置偏移（相对于 popup.py）
        buttonHeight: 32,  // 按钮高度（布局用）
        buttonGap: 10,     // 按钮间距（布局用）
        buttonStartOffset: 16, // 按钮起始位置偏移（相对于 toggleY + toggleHeight）
        closeSize: 23,     // 关闭按钮尺寸
        closeOffsetX: 9,   // 关闭按钮X偏移
        closeOffsetY: 9,   // 关闭按钮Y偏移
        headerIconY: 40,   // 图标Y位置（相对于 popup.py）
        headerTitleY: 47.5,// 标题Y位置（相对于 popup.py）
    },

    // ===== 图标颜色 =====
    icon: {
        glowColor: 'rgba(79, 195, 247, 0.4)',
        outerColor: '#01579B',
        innerColor: '#B3E5FC',
    },
};
