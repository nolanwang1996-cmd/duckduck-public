/**
 * 🛠️ 工具函数
 */
const { ctx, screenWidth, screenHeight } = require('./env.js');
const { IMG } = require('./resources.js');

const vibrate = (type) => {
    if (type === 'heavy') wx.vibrateShort({ type: 'heavy' });
    else wx.vibrateShort({ type: 'light' });
};

/**
 * 🟢 [需求2] 绘制图片（支持等比拉伸，不变形）
 * @param {Image} img - 图片对象
 * @param {number} x - X坐标
 * @param {number} y - Y坐标
 * @param {number} w - 目标宽度
 * @param {number} h - 目标高度
 * @param {boolean} keepAspectRatio - 是否保持宽高比（默认true）
 */
function drawSafe(img, x, y, w, h, keepAspectRatio = true) {
    if (img && img.src && img.complete && w > 0 && h > 0) {
        try {
            if (keepAspectRatio && img.width && img.height) {
                // 计算原始宽高比
                const imgAspectRatio = img.width / img.height;
                const targetAspectRatio = w / h;
                
                let drawW = w;
                let drawH = h;
                let drawX = x;
                let drawY = y;
                
                // 如果目标区域宽高比与图片不一致，按比例缩放并居中
                if (Math.abs(imgAspectRatio - targetAspectRatio) > 0.01) {
                    if (imgAspectRatio > targetAspectRatio) {
                        // 图片更宽，以宽度为准
                        drawH = w / imgAspectRatio;
                        drawY = y + (h - drawH) / 2;
                    } else {
                        // 图片更高，以高度为准
                        drawW = h * imgAspectRatio;
                        drawX = x + (w - drawW) / 2;
                    }
                }
                
                ctx.drawImage(img, drawX, drawY, drawW, drawH);
            } else {
                // 不保持宽高比（向后兼容）
                ctx.drawImage(img, x, y, w, h);
            }
        } catch (e) {
            console.warn('[drawSafe] 绘制失败:', e);
        }
    }
}

function drawBackgroundCover(img) {
    ctx.fillStyle = '#81D4FA'; 
    ctx.fillRect(0, 0, screenWidth, screenHeight);

    if (!img || !img.complete) return;
    try {
        let scale = Math.max(screenWidth / img.width, screenHeight / img.height);
        let drawW = img.width * scale, drawH = img.height * scale;
        let drawX = (screenWidth - drawW) / 2, drawY = (screenHeight - drawH) / 2;
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
    } catch(e) {}
}

function drawText(text, x, y, size, color, opt = {}) {
    ctx.font = `bold ${size}px "Arial Rounded MT Bold", "Verdana", sans-serif`;
    ctx.textAlign = opt.align || 'center'; ctx.textBaseline = 'middle';
    if (opt.stroke) {
        ctx.lineWidth = opt.strokeWidth || 4; ctx.strokeStyle = opt.strokeColor || '#FFFFFF';
        ctx.lineJoin = 'round'; ctx.strokeText(text, x, y);
    } else if (opt.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 2; ctx.shadowOffsetX = 1; ctx.shadowOffsetY = 1;
    }
    ctx.fillStyle = color; ctx.fillText(text, x, y);
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
}

function drawButton(img, x, y, w, h, text, textSize=18) {
    drawSafe(img, x, y, w, h);
    if(text) drawText(text, x + w/2, y + h/2 - 2, textSize, '#FFF', { stroke: true, strokeColor: '#2E3E4E', strokeWidth: 3 });
}

function drawPopupPanel(x, y, w, h, title, modalId = null) {
    // 🟢 [批次F] 统一弹窗皮肤：轻玻璃 + 立体边缘 + 统一关闭按钮
    // 🟢 [任务⑬] 应用弹窗进入/关闭动画
    let transform = { y: 0, alpha: 1 };
    if (modalId) {
        const { getModalTransform } = require('./ui_motion.js');
        transform = getModalTransform(modalId);
    }
    
    ctx.save();
    ctx.globalAlpha = transform.alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, screenWidth, screenHeight);

    // 🟢 [任务⑬] 应用Y偏移动画
    const actualY = y + transform.y;
    
    // 阴影
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.roundRect(x + 3, actualY + 6, w, h, 22);
    ctx.fill();

    // 面板渐变
    const g = ctx.createLinearGradient(x, actualY, x, actualY + h);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, actualY, w, h, 22);
    ctx.fill();

    // 顶部高光带（轻立体）
    ctx.globalAlpha = 0.22 * transform.alpha;
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.beginPath();
    ctx.roundRect(x + 2, actualY + 2, w - 4, Math.max(10, Math.floor(h * 0.10)), 20);
    ctx.fill();
    ctx.globalAlpha = transform.alpha;

    // 底缘暗边（轻立体）
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 1, actualY + 1, w - 2, h - 2, 22);
    ctx.stroke();

    // 描边
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 标题
    if (title) {
        drawText(title, x + w / 2, actualY + 42, 22, '#FFFFFF', { stroke: true, strokeColor: 'rgba(0,0,0,0.30)', strokeWidth: 4 });
    }

    // 关闭按钮（右上）
    const closeSize = 34;
    const cx = x + w - closeSize - 10;
    const cy = actualY + 10;
    // 背景圆 + 微投影
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(cx + closeSize / 2 + 1, cy + closeSize / 2 + 2, closeSize / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(cx + closeSize / 2, cy + closeSize / 2, closeSize / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const closeIcon = (IMG.icon_close && IMG.icon_close.complete) ? IMG.icon_close : (IMG.btn_close && IMG.btn_close.complete ? IMG.btn_close : null);
    if (closeIcon) {
        const s = Math.floor(closeSize * 0.72);
        drawSafe(closeIcon, cx + (closeSize - s) / 2, cy + (closeSize - s) / 2, s, s);
    } else {
        ctx.fillStyle = 'rgba(255,255,255,0.90)';
        ctx.font = "bold 18px Arial";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText("×", cx + closeSize / 2, cy + closeSize / 2);
    }

    ctx.restore();
}

module.exports = {
    vibrate, drawSafe, drawBackgroundCover, drawText, drawButton, drawPopupPanel
};
