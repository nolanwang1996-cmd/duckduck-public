/**
 * 🦆 鸭棚弹窗样式配置
 * 所有尺寸基于屏幕宽度 screenWidth 的百分比
 */

module.exports = {
    // ===== 弹窗整体尺寸 =====
    modal: {
        width: 0.88,         // 🟢 统一：宽度比例（screenWidth * 0.88）
        height: 0.8,         // 高度比例（screenHeight * 0.8）
        minMarginX: 0.027,   // 左右边距最小值（screenWidth * 0.027）
        minMarginY: 0.04,    // 上下边距最小值（screenWidth * 0.04）
    },

    // ===== 标题区域 ===== 🟢 新增
    title: {
        fontSize: 0.07,      // 🟢 统一：标题字号（screenWidth * 0.07）
    },

    // ===== 标签页区域 =====
    tabs: {
        height: 0.1129,       // 标签高度（screenWidth * 0.1129）
        gap: 0.0261,         // 标签间距（screenWidth * 0.0261）
        fontSize: 0.043,     // 字体大小（screenWidth * 0.043）
        padding: 0.05,       // 🟢 统一：内容区域顶部间距（screenWidth * 0.05，与设置弹窗的content.startY统一）
    },

    // ===== 列表区域 =====
    list: {
        gap: 0.026,          // 两个列表之间的间距（screenWidth * 0.026）
        headerHeight: 0.1178,  // 列表头部高度（screenWidth * 0.1178）
        itemHeight: 0.149,    // 列表项高度（screenWidth * 0.149）
        itemGap: 0.0153,      // 列表项之间的间距（screenWidth * 0.0153）
        padding: 0.016,      // 列表内边距（screenWidth * 0.016）
        radius: 0.04,       // 列表圆角（screenWidth * 0.04）
        bgColor: 'rgba(255,255,255,0.12)',
        borderColor: 'rgba(255,255,255,0.18)',
    },

    // ===== 列表项 =====
    item: {
        padding: 0.032,      // 列表项内边距（screenWidth * 0.032）
        radius: 0.037,     // 列表项圆角（screenWidth * 0.037）
        bgColorField: 'rgba(33, 150, 243, 0.15)',  // 水面列表项背景（浅蓝色）
        bgColorBarn: 'rgba(76, 175, 80, 0.15)',    // 鸭棚列表项背景（浅绿色）
        borderColor: 'rgba(255,255,255,0.10)',
        
        // 文字（🟢 修改为深色，适配白色背景）
        nameFontSize: 0.0329,  // 名称字号（screenWidth * 0.0329）
        nameColor: '#333333',  // 深灰色，在白色背景上清晰可见
        priceFontSize: 0.032, // 价格字号（screenWidth * 0.032）
        priceColor: '#666666',  // 中灰色，在白色背景上清晰可见
        nameOffsetX: 0.032,   // 名称X偏移（screenWidth * 0.032）
        nameOffsetY: 0.021,   // 名称Y偏移（screenWidth * 0.021）
        priceOffsetX: 0.032,  // 价格X偏移（screenWidth * 0.032）
        priceOffsetY: 0.064,  // 价格Y偏移（screenWidth * 0.064）
        
        // 按钮
        buttonWidth: 0.1403,   // 按钮宽度（screenWidth * 0.1403）
        buttonHeight: 0.0727,  // 按钮高度（screenWidth * 0.0727）
        buttonGap: 0.0178,     // 按钮间距（screenWidth * 0.0178）
        buttonFontSize: 0.037, // 按钮字号（screenWidth * 0.037）
        buttonOffsetX: 0.0311, // 按钮X偏移（从右边计算，screenWidth * 0.0311）
        
        // 进度条
        progressBarHeight: 0.0145,  // 进度条高度（screenWidth * 0.0145）
        progressBarOffsetY: 0.0442, // 进度条Y偏移（相对于价格文字，screenWidth * 0.0442）
        progressBarRadius: 0.008,   // 进度条圆角（screenWidth * 0.008）
    },

    // ===== 分页控制 =====
    pagination: {
        buttonWidth: 0.1,   // 分页按钮宽度（screenWidth * 0.1）
        buttonHeight: 0.0724,  // 分页按钮高度（screenWidth * 0.0724）
        fontSize: 0.0365,      // 页码字号（screenWidth * 0.0365）
        fontColor: '#666666',  // 🟢 修改为深色，适配白色背景
        offsetX: 0.05,       // 分页控制X偏移（从右边计算，screenWidth * 0.05）
        offsetY: 0.0227,      // 分页控制Y偏移（screenWidth * 0.0227）
    },
};
