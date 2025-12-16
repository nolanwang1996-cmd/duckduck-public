/**
 * ✨ Particles - 极简粒子系统
 * 🟢 [任务⑭] 金币飞入 + 订单交付爆点
 */

const { state } = require('./model.js');
const { screenWidth, screenHeight, ctx } = require('./env.js');
const { IMG } = require('./resources.js');
const { drawSafe, drawText } = require('./utils.js');

// 🟢 [任务⑭] 金币粒子类
class CoinParticle {
    constructor(fromX, fromY, toX, toY, amount) {
        this.x = fromX;
        this.y = fromY;
        this.startX = fromX;
        this.startY = fromY;
        this.targetX = toX;
        this.targetY = toY;
        this.amount = amount;
        this.progress = 0;
        this.speed = 0.08; // 动画速度
        this.scale = 1.0;
        this.alpha = 1.0;
        this.alive = true;
    }
    
    update() {
        if (!this.alive) return;
        
        this.progress += this.speed;
        if (this.progress >= 1.0) {
            this.progress = 1.0;
            this.alive = false;
            // 🟢 [任务⑬] 触发HUD金币跳动
            const { triggerHudBounce } = require('./ui_motion.js');
            triggerHudBounce('coin');
            return;
        }
        
        // 使用缓动函数（easeOutCubic）
        const t = this.progress;
        const easeT = 1 - Math.pow(1 - t, 3);
        
        // 计算当前位置
        this.x = this.startX + (this.targetX - this.startX) * easeT;
        this.y = this.startY + (this.targetY - this.startY) * easeT;
        
        // 添加轻微弧线（向上抛）
        const arcHeight = 30;
        this.y -= Math.sin(easeT * Math.PI) * arcHeight;
        
        // 缩放和透明度（接近目标时）
        if (t > 0.7) {
            this.scale = 1.0 - (t - 0.7) / 0.3 * 0.3;
            this.alpha = 1.0 - (t - 0.7) / 0.3;
        }
    }
    
    draw() {
        if (!this.alive) return;
        
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.translate(this.x, this.y);
        ctx.scale(this.scale, this.scale);
        
        // 绘制金币图标
        if (IMG.icon_coin && IMG.icon_coin.complete) {
            drawSafe(IMG.icon_coin, -12, -12, 24, 24);
        } else {
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // 绘制金额文字（如果金额较大）
        if (this.amount > 1) {
            ctx.font = 'bold 12px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#FFD700';
            ctx.strokeStyle = 'rgba(0,0,0,0.5)';
            ctx.lineWidth = 2;
            ctx.strokeText(`+${this.amount.toFixed(0)}`, 0, -20);
            ctx.fillText(`+${this.amount.toFixed(0)}`, 0, -20);
        }
        
        ctx.restore();
    }
}

// 🟢 [任务⑭] Spark粒子类（小星星/泡泡）
class SparkParticle {
    constructor(x, y, color = '#FFD700') {
        this.x = x;
        this.y = y;
        this.startX = x;
        this.startY = y;
        this.vx = (Math.random() - 0.5) * 4;
        this.vy = (Math.random() - 0.5) * 4 - 2; // 向上
        this.life = 1.0;
        this.size = 4 + Math.random() * 4;
        this.color = color;
        this.rotation = Math.random() * Math.PI * 2;
        this.rotationSpeed = (Math.random() - 0.5) * 0.3;
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.1; // 重力
        this.life -= 0.02;
        this.rotation += this.rotationSpeed;
        this.size *= 0.98;
        
        if (this.life <= 0 || this.size < 1) {
            this.life = 0;
        }
    }
    
    draw() {
        if (this.life <= 0) return;
        
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        
        // 绘制星星
        ctx.fillStyle = this.color;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
            const angle = (i * 4 * Math.PI / 5) - Math.PI / 2;
            const x = Math.cos(angle) * this.size;
            const y = Math.sin(angle) * this.size;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        
        ctx.restore();
    }
}

// 🟢 [任务⑭] 生成金币飞入动画
function spawnCoin(fromX, fromY, toX, toY, amount) {
    if (!state.coinParticles) state.coinParticles = [];
    state.coinParticles.push(new CoinParticle(fromX, fromY, toX, toY, amount));
}

// 🟢 [任务⑭] 生成Spark粒子
function spawnSpark(x, y, color = '#FFD700', count = 5) {
    if (!state.sparkParticles) state.sparkParticles = [];
    for (let i = 0; i < count; i++) {
        state.sparkParticles.push(new SparkParticle(x, y, color));
    }
}

// 🟢 [任务⑭] 更新所有粒子
function updateParticles() {
    if (state.coinParticles) {
        state.coinParticles.forEach(p => p.update());
        state.coinParticles = state.coinParticles.filter(p => p.alive);
    }
    
    if (state.sparkParticles) {
        state.sparkParticles.forEach(p => p.update());
        state.sparkParticles = state.sparkParticles.filter(p => p.life > 0);
    }
}

// 🟢 [任务⑭] 绘制所有粒子
function drawParticles() {
    if (state.coinParticles) {
        state.coinParticles.forEach(p => p.draw());
    }
    
    if (state.sparkParticles) {
        state.sparkParticles.forEach(p => p.draw());
    }
}

module.exports = {
    spawnCoin,
    spawnSpark,
    updateParticles,
    drawParticles
};

