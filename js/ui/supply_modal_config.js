/**
 * 📦 商店弹窗样式配置
 * 所有尺寸基于屏幕宽度 screenWidth 的百分比
 */

module.exports = {
    // ===== 弹窗整体尺寸 =====
    modal: {
        width: 0.88,         // 🟢 统一：宽度比例（screenWidth * 0.88）
        height: 0.6929,       // 高度比例（screenHeight * 0.6929）
        minMarginX: 0.027,   // 左右边距最小值（screenWidth * 0.027）
        minMarginY: 0.0522,  // 上下边距最小值（screenWidth * 0.0522）
    },

    // ===== 标题区域 ===== 🟢 新增
    title: {
        fontSize: 0.07,      // 🟢 统一：标题字号（screenWidth * 0.07）
    },

    // ===== 标签页区域 =====
    tabs: {
        height: 0.1085,      // 标签高度（screenWidth * 0.1085）
        gap: 0.0131,         // 标签间距（screenWidth * 0.0131）
        fontSize: 0.045,     // 字体大小（screenWidth * 0.045）
        fontWeight: 'bold',
        fontFamily: 'Arial',
        padding: 0.05,       // 🟢 统一：内容区域顶部间距（screenWidth * 0.05，与设置弹窗的content.startY统一）
    },

    // ===== 商品卡片（2x2网格布局） =====
    item: {
        // 网格布局参数
        gap: 0.0267,         // 卡片间距（screenWidth * 0.0267）
        cardHeight: 0.3733,  // 卡片高度（screenWidth * 0.3733）
        cardRadius: 0.04,     // 卡片圆角（screenWidth * 0.04）
        cardBgColor: '#fffef5',  // 卡片背景色
        cardBorderColor: 'rgba(224, 224, 224, 0.5)',  // 卡片边框颜色
        cardBorderWidth: 0.0027,  // 卡片边框宽度（screenWidth * 0.0027）
        
        // 图标参数
        cardIconSize: 0.0853,    // 卡片图标尺寸（screenWidth * 0.0853）
        cardIconOffsetY: 0.08,    // 图标Y偏移（screenWidth * 0.08）
        
        // 名称参数
        cardNameFontSize: 0.0377,    // 卡片名称字号（screenWidth * 0.0377）
        cardNameColor: '#5D4037',     // 卡片名称颜色
        cardNameOffsetY: 0.2213,       // 名称Y偏移（screenWidth * 0.2213）
        
        // 解锁状态按钮参数
        unlockBtnHeight: 0.048,       // 解锁按钮高度（screenWidth * 0.048）
        unlockBtnWidth: 0.1609,         // 解锁按钮宽度（screenWidth * 0.1609）
        unlockBtnOffsetY: 0.145,       // 解锁按钮Y偏移（screenWidth * 0.145）
        unlockBtnFontSize: 0.0258,     // 解锁按钮字号（screenWidth * 0.0258）
        unlockBtnTextColor: '#FFFFFF', // 解锁按钮文字颜色
        unlockBtnColorTop: '#66BB6A',  // 已解锁按钮顶部颜色（绿色）
        unlockBtnColorBottom: '#4CAF50', // 已解锁按钮底部颜色
        unlockBtnColorLockedTop: '#4FC3F7',   // 未解锁按钮顶部颜色（蓝色）
        unlockBtnColorLockedBottom: '#0288D1', // 未解锁按钮底部颜色
        
        // 购买按钮参数
        buyBtnHeight: 0.0589,          // 购买按钮高度（screenWidth * 0.0589）
        buyBtnMarginX: 0.0379,       // 购买按钮左右边距（screenWidth * 0.0379）
        buyBtnMarginY: 0.0167,        // 购买按钮底部边距（screenWidth * 0.0167）
        buyBtnRadius: 0.0213,        // 购买按钮圆角（screenWidth * 0.0213）
        buyBtnFontSize: 0.0229,       // 购买按钮字号（screenWidth * 0.0229）
    },

    // ===== 页面导航 =====
    pagination: {
        arrowSize: 0.0692,        // 箭头按钮尺寸（screenWidth * 0.0692）
        arrowGap: 0.0822,        // 箭头间距（screenWidth * 0.0822）
        arrowColor: '#1E88E5',
        arrowBgColor: 'rgba(255,255,255,0.3)',
        fontSize: 0.0438,        // 页码字号（screenWidth * 0.0438）
        fontColor: '#1E88E5',
        offsetY: 0.084,         // 导航区域Y偏移（screenWidth * 0.084）
    },

    // ===== 提示区域 =====
    notice: {
        height: 0.0875,          // 提示区域高度（screenWidth * 0.0875）
        margin: 0.0245,         // 提示区域边距（screenWidth * 0.0245）
        radius: 0.048,          // 提示区域圆角（screenWidth * 0.048）
        fontSize: 0.037,         // 提示文字字号（screenWidth * 0.037）
        fontColor: '#FFFFFF',
        bgColorInfo: 'rgba(0,0,0,0.32)',
        bgColorError: 'rgba(244,67,54,0.32)',
    },

    // ===== 背包Tab（消耗品） ===== 🟢 新增
    bag: {
        rowHeight: 0.1867,       // 列表项高度（screenWidth * 0.1867，约70px）
        rowGap: 0.0267,          // 列表项间距（screenWidth * 0.0267，约10px）
        rowRadius: 0.0373,       // 列表项圆角（screenWidth * 0.0373，约14px）
        rowBgColor: 'rgba(0,0,0,0.18)',  // 列表项背景色
        
        iconSize: 0.096,         // 图标尺寸（screenWidth * 0.096，约36px）
        iconOffsetX: 0.0267,     // 图标X偏移（screenWidth * 0.0267，约10px）
        iconOffsetY: 0.0267,     // 图标Y偏移（screenWidth * 0.0267，约10px）
        
        nameFontSize: 0.0427,    // 名称字号（screenWidth * 0.0427，约16px）
        nameColor: '#FFFFFF',     // 名称颜色
        nameOffsetX: 0.1493,     // 名称X偏移（screenWidth * 0.1493，约56px）
        nameOffsetY: 0.064,      // 名称Y偏移（screenWidth * 0.064，约24px）
        nameStrokeColor: 'rgba(0,0,0,0.25)',  // 名称描边颜色
        nameStrokeWidth: 0.0053, // 名称描边宽度（screenWidth * 0.0053，约2px）
        
        priceFontSize: 0.0347,   // 价格字号（screenWidth * 0.0347，约13px）
        priceColor: 'rgba(255,255,255,0.78)',  // 价格颜色
        priceOffsetX: 0.1493,    // 价格X偏移（screenWidth * 0.1493，约56px）
        priceOffsetY: 0.1173,    // 价格Y偏移（screenWidth * 0.1173，约44px）
        
        useBtnWidth: 0.2187,    // 使用按钮宽度（screenWidth * 0.2187，约82px）
        useBtnHeight: 0.096,     // 使用按钮高度（screenWidth * 0.096，约36px）
        useBtnOffsetX: 0.2453,   // 使用按钮X偏移（从右边计算，screenWidth * 0.2453，约92px）
        useBtnOffsetY: 0.0267,   // 使用按钮Y偏移（screenWidth * 0.0267，约10px）
        useBtnFontSize: 0.0427,  // 使用按钮字号（screenWidth * 0.0427，约16px）
    },

    // ===== 装备Tab（耐久品+永久品） ===== 🟢 新增
    gear: {
        rowHeight: 0.1867,       // 列表项高度（screenWidth * 0.1867，约70px）
        rowGap: 0.0267,          // 列表项间距（screenWidth * 0.0267，约10px）
        rowRadius: 0.0373,       // 列表项圆角（screenWidth * 0.0373，约14px）
        rowBgColor: 'rgba(0,0,0,0.18)',  // 列表项背景色
        
        iconSize: 0.096,         // 图标尺寸（screenWidth * 0.096，约36px）
        iconOffsetX: 0.0267,     // 图标X偏移（screenWidth * 0.0267，约10px）
        iconOffsetY: 0.0267,     // 图标Y偏移（screenWidth * 0.0267，约10px）
        
        nameFontSize: 0.0427,    // 名称字号（screenWidth * 0.0427，约16px）
        nameColor: '#FFFFFF',     // 名称颜色
        nameOffsetX: 0.1493,     // 名称X偏移（screenWidth * 0.1493，约56px）
        nameOffsetY: 0.0587,     // 名称Y偏移（screenWidth * 0.0587，约22px）
        nameStrokeColor: 'rgba(0,0,0,0.25)',  // 名称描边颜色
        nameStrokeWidth: 0.0053, // 名称描边宽度（screenWidth * 0.0053，约2px）
        
        priceFontSize: 0.0373,   // 价格字号（screenWidth * 0.0373，约14px）
        priceColor: 'rgba(255,255,255,0.80)',  // 价格颜色
        priceOffsetX: 0.1493,    // 价格X偏移（screenWidth * 0.1493，约56px）
        priceOffsetY: 0.1173,    // 价格Y偏移（screenWidth * 0.1173，约44px）
        
        durabilityFontSize: 0.032,  // 耐久度字号（screenWidth * 0.032，约12px）
        durabilityColor: 'rgba(255,255,255,0.70)',  // 耐久度颜色
        durabilityOffsetX: 0.1493,  // 耐久度X偏移（screenWidth * 0.1493，约56px）
        durabilityOffsetY: 0.1387,  // 耐久度Y偏移（screenWidth * 0.1387，约52px）
        
        repairBtnWidth: 0.2133,    // 修理按钮宽度（screenWidth * 0.2133，约80px）
        repairBtnHeight: 0.096,    // 修理按钮高度（screenWidth * 0.096，约36px）
        repairBtnOffsetX: 0.2507,  // 修理按钮X偏移（从右边计算，screenWidth * 0.2507，约94px）
        repairBtnOffsetY: 0.0267,  // 修理按钮Y偏移（screenWidth * 0.0267，约10px）
        repairBtnFontSize: 0.0427, // 修理按钮字号（screenWidth * 0.0427，约16px）
    },
};

