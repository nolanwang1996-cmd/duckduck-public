/**
 * 📦 生鲜仓库弹窗样式配置
 * 所有尺寸基于屏幕宽度 screenWidth 的百分比
 * 🟢 更新：支持更多元素的Y轴位置调整
 */

module.exports = {
    // ===== 弹窗整体尺寸 =====
    modal: {
        width: 0.88,         // 🟢 统一：宽度比例（screenWidth * 0.88）
        height: 0.5628,       // 高度比例（screenHeight * 0.5628）
        minMarginX: 0.027,   // 左右边距最小值（screenWidth * 0.027）
        minMarginY: 0.0246,  // 上下边距最小值（screenWidth * 0.0246）
    },

    // ===== 标题区域 =====
    title: {
        offsetY: 0,          // 标题Y轴偏移（screenWidth * offsetY，正值向下）
        fontSize: 0.07,       // 🟢 统一：标题字号（screenWidth * 0.07）
        iconOffsetX: 0.173,   // 图标X偏移
        iconOffsetY: -0.004,  // 图标Y偏移（负值表示在标题区域）
        iconGlowRadius: 0.08, // 光环半径
        iconOuterRadius: 0.053,// 外圆半径
        iconInnerRadius: 0.04,// 内圆半径
    },

    // ===== 提示条区域 =====
    tip: {
        offsetY: 0,          // 🟢 新增：提示条Y轴偏移（screenWidth * offsetY，正值向下，相对于contentRect.y）
        height: 0.0685,      // 🟢 更新：提示条高度（screenWidth * 0.0685）
        margin: 0.0234,      // 🟢 更新：提示条外边距（screenWidth * 0.0234）
        radius: 0.0384,       // 🟢 更新：提示条圆角（screenWidth * 0.0384）
        bgColor: 'rgba(255, 152, 0, 0.15)', // 🟢 更新：背景颜色
        borderColor: 'rgba(255, 152, 0, 0.3)', // 🟢 新增：边框颜色
        borderWidth: 0.0053,  // 🟢 新增：边框宽度（screenWidth * 0.0053）
        iconSize: 0.048,     // 灯泡图标尺寸（screenWidth * 0.048）
        iconOffsetX: 0.02,   // 🟢 更新：图标X偏移（screenWidth * 0.02）
        fontSize: 0.0291,    // 🟢 更新：提示文字字号（screenWidth * 0.0291）
        fontColor: '#E65100', // 🟢 更新：提示文字颜色
        textOffsetX: 0.0599, // 🟢 更新：文字X偏移（screenWidth * 0.0599）
    },

    // ===== 标签页区域 =====
    tabs: {
        height: 0.1066,      // 🟢 更新：标签高度（screenWidth * 0.1066）
        gap: 0.0434,        // 🟢 更新：标签间距（screenWidth * 0.0434）
        fontSize: 0.041,    // 🟢 更新：字体大小（screenWidth * 0.041）
        padding: 0,         // 🟢 更新：内容区域顶部间距（screenWidth * 0）
        activeColorTop: '#FFD54F',    // 选中标签顶部颜色（黄色）
        activeColorBottom: '#FFB300', // 选中标签底部颜色（深黄色）
        activeTextColor: '#3E2723',  // 选中标签文字颜色（深色）
    },

    // ===== 商品卡片 =====
    card: {
        columns: 2,          // 列数
        gap: 0.0643,        // 🟢 更新：卡片间距（screenWidth * 0.0643）
        width: 0.3698,      // 🟢 更新：卡片宽度（screenWidth * 0.3698）
        height: 0.4528,     // 🟢 更新：卡片高度（screenWidth * 0.4528）
        radius: 0.04,       // 🟢 更新：卡片圆角（screenWidth * 0.04）
        bgColor: '#FFFFFF',  // 卡片背景色
        borderWidth: 0.0028, // 🟢 更新：边框宽度（screenWidth * 0.0028）
        borderColorActive: '#4CAF50',   // 有库存时的边框颜色（绿色）
        borderColorInactive: '#E0E0E0', // 无库存时的边框颜色（灰色）
        
        // 数量徽章
        badgeSize: 0.0661,  // 🟢 更新：徽章尺寸（screenWidth * 0.0661）
        badgeOffsetX: 0.2793, // 🟢 更新：徽章X偏移（从右边，screenWidth * 0.2793）
        badgeOffsetY: 0.0173, // 🟢 更新：徽章Y偏移（screenWidth * 0.0173）
        badgeFontSize: 0.0215, // 🟢 更新：徽章字号（screenWidth * 0.0215）
        badgeBgColorTop: '#66BB6A',    // 徽章背景顶部颜色
        badgeBgColorBottom: '#4CAF50', // 徽章背景底部颜色
        badgeTextColor: '#FFFFFF',     // 徽章文字颜色
        
        // 图标
        iconSize: 0.1288,   // 🟢 更新：图标尺寸（screenWidth * 0.1288）
        iconOffsetY: 0.133, // 🟢 更新：图标Y偏移（screenWidth * 0.133）
        
        // 名称
        nameFontSize: 0.0405, // 🟢 更新：名称字号（screenWidth * 0.0405）
        nameColor: '#5D4037', // 名称颜色
        nameOffsetY: 0.24,   // 名称Y偏移（screenWidth * 0.24）
        
        // 价格
        priceFontSize: 0.0435, // 🟢 更新：价格字号（screenWidth * 0.0435）
        priceColor: '#FF9800', // 价格颜色（橙色）
        priceColorEmpty: '#9E9E9E', // 无库存时价格颜色（灰色）
        priceOffsetY: 0.3531,  // 🟢 更新：价格Y偏移（screenWidth * 0.3531）
    },

    // ===== 底部按钮 =====
    button: {
        height: 0.1239,      // 🟢 更新：按钮高度（screenWidth * 0.1239）
        margin: 0.1,         // 🟢 更新：按钮外边距（screenWidth * 0.1）
        radius: 0.0347,      // 按钮圆角（screenWidth * 0.0347）
        fontSize: 0.0362,    // 🟢 更新：按钮字号（screenWidth * 0.0362）
        iconSize: 0.0427,    // 图标尺寸（screenWidth * 0.0427）
        iconOffsetX: 0.08,   // 图标X偏移（screenWidth * 0.08）
        bgColorTop: '#66BB6A',    // 🟢 新增：按钮背景顶部颜色
        bgColorBottom: '#4CAF50', // 🟢 新增：按钮背景底部颜色
        textColor: '#FFFFFF',     // 🟢 新增：按钮文字颜色
    },
};


