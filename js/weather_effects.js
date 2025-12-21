/**
 * 🌦️ 程序化天气效果系统
 * 使用代码实现动态天气效果，替代静态遮罩
 */

const { screenWidth, screenHeight, ctx } = require('./env.js');
const { state } = require('./model.js');

// 天气粒子系统
class WeatherParticle {
    constructor(x, y, type, intensity = 1.0) {
        this.x = x;
        this.y = y;
        this.type = type; // 'rain', 'snow', 'fog'
        this.intensity = intensity; // 强度倍率
        
        if (type === 'rain') {
            this.vx = (Math.random() - 0.5) * 0.5 * intensity; // 轻微横向偏移，受强度影响
            this.vy = (8 + Math.random() * 4) * intensity; // 快速下落，受强度影响
            this.length = (15 + Math.random() * 10) * intensity;
            this.width = 1.5 * intensity;
        } else if (type === 'snow') {
            this.vx = (Math.random() - 0.5) * 1.5; // 横向飘动
            this.vy = (1 + Math.random() * 1.5) * intensity; // 缓慢下落，受强度影响
            this.size = (3 + Math.random() * 4) * intensity; // 雪花基础大小受强度影响
            // 🟢 [优化雪花] 生成不规则的椭圆尺寸（接近正圆但不是特别圆）
            const baseSize = this.size;
            // 随机生成椭圆的宽高，在 baseSize 的 0.7-1.3 倍之间，接近正圆但不完全圆
            this._ellipseW = baseSize * (0.7 + Math.random() * 0.6);
            this._ellipseH = baseSize * (0.7 + Math.random() * 0.6);
            this.rotation = Math.random() * Math.PI * 2;
            this.rotationSpeed = (Math.random() - 0.5) * 0.1;
            this.wobble = Math.random() * Math.PI * 2; // 摆动相位
            this.wobbleSpeed = 0.02 + Math.random() * 0.03;
        } else if (type === 'fog') {
            // 🟢 [修复雾霾速度] 调整移动速度，能感觉到动但不要闪
            this.vx = (Math.random() - 0.5) * 0.5;  // 调整为 0.5，更快
            this.vy = (Math.random() - 0.5) * 0.5;  // 调整为 0.5，更快
            this.size = (50 + Math.random() * 100) * intensity; // 雾团大小受强度影响
            this.alpha = (0.1 + Math.random() * 0.15) * intensity; // 透明度受强度影响
            this.life = 1.0;
            this.lifeDecay = 0.0003 + Math.random() * 0.0002; // 🟢 [修复] 降低生命值衰减速度
        }
    }
    
    update() {
        if (this.type === 'rain') {
            this.x += this.vx;
            this.y += this.vy;
            // 如果超出屏幕，重新从顶部生成
            if (this.y > screenHeight) {
                this.y = -20;
                this.x = Math.random() * screenWidth;
            }
        } else if (this.type === 'snow') {
            this.x += this.vx;
            this.y += this.vy;
            this.rotation += this.rotationSpeed;
            this.wobble += this.wobbleSpeed;
            // 添加轻微的摆动效果（左右飘动）
            this.x += Math.sin(this.wobble) * 0.3;
            // 如果超出屏幕底部，重新从顶部生成
            if (this.y > screenHeight + 20) {
                this.y = -20 - Math.random() * 50; // 从屏幕上方随机位置开始
                this.x = Math.random() * screenWidth;
                this.rotation = Math.random() * Math.PI * 2;
                this.wobble = Math.random() * Math.PI * 2;
            }
            // 如果横向超出屏幕，重新定位到屏幕内
            if (this.x < -20) this.x = screenWidth + 20;
            if (this.x > screenWidth + 20) this.x = -20;
        } else if (this.type === 'fog') {
            this.x += this.vx;
            this.y += this.vy;
            this.life -= this.lifeDecay;
            // 如果超出屏幕或生命值耗尽，重新生成
            if (this.y < -50 || this.y > screenHeight + 50 || 
                this.x < -50 || this.x > screenWidth + 50 || 
                this.life <= 0) {
                this.x = Math.random() * screenWidth;
                this.y = Math.random() * screenHeight;
                this.life = 1.0;
                this.alpha = 0.1 + Math.random() * 0.15;
            }
        }
    }
    
    draw() {
        ctx.save();
        
        if (this.type === 'rain') {
            // 绘制雨滴（细线）
            ctx.strokeStyle = 'rgba(200, 220, 255, 0.6)';
            ctx.lineWidth = this.width;
            ctx.beginPath();
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(this.x - this.vx * 2, this.y - this.length);
            ctx.stroke();
        } else if (this.type === 'snow') {
            // 🟢 [优化雪花] 绘制不规则的椭圆（接近正圆但不是特别圆）
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate(this.rotation);
            
            // 使用随机的不规则椭圆参数（在构造函数中已设置）
            // this.size 是基础大小，this._ellipseW 和 this._ellipseH 是椭圆的宽高
            const w = this._ellipseW || this.size;
            const h = this._ellipseH || this.size;
            
            // 使用渐变让雪花更自然
            const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h));
            gradient.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
            gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.85)');
            gradient.addColorStop(1, 'rgba(255, 255, 255, 0.3)');
            ctx.fillStyle = gradient;
            
            // 绘制椭圆
            ctx.beginPath();
            ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.restore();
        } else if (this.type === 'fog') {
            // 绘制雾（圆形渐变）- 🟢 [修复] 使用更柔和的渐变
            const gradient = ctx.createRadialGradient(
                this.x, this.y, 0,
                this.x, this.y, this.size
            );
            gradient.addColorStop(0, `rgba(200, 200, 200, ${this.alpha})`);
            gradient.addColorStop(0.3, `rgba(190, 190, 190, ${this.alpha * 0.7})`);
            gradient.addColorStop(0.6, `rgba(180, 180, 180, ${this.alpha * 0.4})`);
            gradient.addColorStop(1, `rgba(160, 160, 160, 0)`);
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();
    }
}

// 天气粒子管理器
class WeatherSystem {
    constructor() {
        this.particles = [];
        this.weatherType = null;
        this.intensity = 1.0; // 默认强度
        this.baseParticleCount = {
            rain: 150,   // 雨滴基础数量
            snow: 80,    // 雪花基础数量
            fog: 30      // 雾团基础数量
        };
    }
    
    setWeather(weatherType, intensity = 1.0) {
        // 处理天气类型映射：cold -> snow, drought -> heat, snow -> snow
        let particleType = weatherType;
        if (weatherType === 'cold' || weatherType === 'snow') particleType = 'snow';  // 🟢 [修复] 支持 'snow' 类型
        else if (weatherType === 'drought') particleType = 'heat';
        
        // 如果天气类型和强度都没变，不重新生成
        if (this.weatherType === weatherType && Math.abs(this.intensity - intensity) < 0.01) {
            return;
        }
        
        this.weatherType = weatherType;
        this.intensity = intensity;
        this.particles = [];
        
        if (particleType === 'rain' || particleType === 'snow' || particleType === 'fog') {
            // 根据强度调整粒子数量（强度越高，粒子越多）
            const baseCount = this.baseParticleCount[particleType] || 100;
            const count = Math.floor(baseCount * intensity);
            
            for (let i = 0; i < count; i++) {
                let x, y;
                
                if (particleType === 'snow') {
                    // 雪花：从屏幕顶部随机位置生成
                    x = Math.random() * screenWidth;
                    y = -20 - Math.random() * 100; // 从屏幕上方开始
                } else if (particleType === 'rain') {
                    // 雨滴：从屏幕顶部随机位置生成
                    x = Math.random() * screenWidth;
                    y = -20 - Math.random() * 50; // 从屏幕上方开始
                } else {
                    // 雾：在屏幕内随机生成
                    x = Math.random() * screenWidth;
                    y = Math.random() * screenHeight;
                }
                
                this.particles.push(new WeatherParticle(x, y, particleType, intensity));
            }
        }
    }
    
    update() {
        if (!this.weatherType || this.weatherType === 'normal' || this.weatherType === 'heat') {
            return;
        }
        
        this.particles.forEach(p => p.update());
    }
    
    draw() {
        if (!this.weatherType || this.weatherType === 'normal' || this.weatherType === 'heat') {
            return;
        }
        
        this.particles.forEach(p => p.draw());
    }
}

// 全局天气系统实例
let weatherSystem = null;

/**
 * 初始化天气系统
 */
function initWeatherSystem() {
    if (!weatherSystem) {
        weatherSystem = new WeatherSystem();
    }
}

/**
 * 更新天气效果
 */
function updateWeatherEffects(weatherType) {
    if (!weatherSystem) initWeatherSystem();
    
    // 获取天气强度（从 state.env.intensity 或关卡配置）
    const intensity = (state && state.env && state.env.intensity) || 1.0;
    
    weatherSystem.setWeather(weatherType, intensity);
    weatherSystem.update();
}

/**
 * 绘制下雨效果
 */
function drawRainEffect() {
    ctx.save();
    const intensity = (state && state.env && state.env.intensity) || 1.0;
    ctx.globalAlpha = 0.7 * intensity;
    
    // 绘制雨滴粒子
    if (weatherSystem) {
        weatherSystem.draw();
    }
    
    // 添加整体色调调整（稍微变暗）
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgba(150, 180, 220, ${0.1 * intensity})`;
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    ctx.globalCompositeOperation = 'source-over';
    
    ctx.restore();
}

/**
 * 绘制下雪效果
 */
function drawSnowEffect() {
    ctx.save();
    const intensity = (state && state.env && state.env.intensity) || 1.0;
    ctx.globalAlpha = 0.9 * intensity;
    
    // 绘制雪花粒子
    if (weatherSystem) {
        weatherSystem.draw();
    }
    
    // 添加整体色调调整（稍微变冷）
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgba(200, 220, 240, ${0.08 * intensity})`;
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    ctx.globalCompositeOperation = 'source-over';
    
    ctx.restore();
}

/**
 * 绘制大雾效果
 */
function drawFogEffect() {
    ctx.save();
    const intensity = (state && state.env && state.env.intensity) || 1.0;
    
    // 绘制雾粒子
    if (weatherSystem) {
        weatherSystem.draw();
    }
    
    // 添加整体雾化效果（使用多层渐变）
    const fogLayers = 3;
    const frameCount = (state && state.frameCount) || 0;
    for (let i = 0; i < fogLayers; i++) {
        const alpha = (0.15 - i * 0.03) * intensity;
        // 🟢 [修复雾霾速度] 调整渐变层移动速度，能感觉到动但不要闪
        const offset = frameCount * 0.25 + i * 100;  // 调整为 0.25，更快
        
        // 创建水平渐变（模拟雾的流动）
        const gradient = ctx.createLinearGradient(
            (offset % (screenWidth * 2)) - screenWidth, 0,
            (offset % (screenWidth * 2)) - screenWidth + screenWidth, 0
        );
        gradient.addColorStop(0, `rgba(200, 200, 200, 0)`);
        gradient.addColorStop(0.3, `rgba(200, 200, 200, ${alpha})`);
        gradient.addColorStop(0.7, `rgba(200, 200, 200, ${alpha})`);
        gradient.addColorStop(1, `rgba(200, 200, 200, 0)`);
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, screenWidth, screenHeight);
    }
    
    // 添加整体色调调整（变灰）
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgba(180, 180, 180, ${0.1 * intensity})`;
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    ctx.globalCompositeOperation = 'source-over';
    
    ctx.restore();
}

/**
 * 绘制热浪效果
 * 竖向的半透明随机波浪效果
 */
function drawHeatEffect() {
    ctx.save();
    
    const frameCount = (state && state.frameCount) || 0;
    const intensity = (state && state.env && state.env.intensity) || 1.0;
    const time = frameCount * 0.03;
    
    // 创建竖向热浪波纹效果（多层垂直波浪）
    const layers = 3;
    for (let layer = 0; layer < layers; layer++) {
        const layerTime = time + layer * Math.PI * 0.5;
        const waveAmplitude = 8 + layer * 4; // 波浪幅度
        const waveFrequency = 0.02 + layer * 0.01; // 波浪频率
        const alpha = (0.12 - layer * 0.03) * intensity; // 透明度，受强度影响
        
        // 绘制竖向波浪（从下往上）
        ctx.strokeStyle = `rgba(255, 200, 100, ${alpha})`;
        ctx.lineWidth = 2 + layer;
        
        // 创建多条竖向波浪线
        const waveCount = 8 + layer * 2; // 波浪线数量
        for (let w = 0; w < waveCount; w++) {
            const baseX = (screenWidth / waveCount) * w + (screenWidth / waveCount) * 0.5;
            const waveOffset = Math.sin(layerTime * 0.5 + w) * 20; // 每条线的随机偏移
            
            ctx.beginPath();
            for (let y = 0; y < screenHeight; y += 3) {
                // 竖向波浪：x 方向波动
                const wave = Math.sin(y * waveFrequency + layerTime + w * 0.5) * waveAmplitude;
                const px = baseX + wave + waveOffset;
                const py = y;
                
                if (y === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.stroke();
        }
    }
    
    // 添加整体色调调整（变暖，偏黄）
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgba(255, 220, 150, ${0.12 * intensity})`;
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    ctx.globalCompositeOperation = 'source-over';
    
    // 添加顶部热浪光晕
    const heatGradient = ctx.createLinearGradient(0, 0, 0, screenHeight * 0.3);
    heatGradient.addColorStop(0, `rgba(255, 200, 100, ${0.2 * intensity})`);
    heatGradient.addColorStop(1, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = heatGradient;
    ctx.fillRect(0, 0, screenWidth, screenHeight * 0.3);
    
    ctx.restore();
}

/**
 * 绘制天气效果（主函数）
 */
function drawWeatherEffects(weatherType) {
    if (!weatherType || weatherType === 'normal') {
        return;
    }
    
    // 确保天气系统已初始化
    if (!weatherSystem) {
        initWeatherSystem();
    }
    
    // 更新天气类型（如果变化了）
    weatherSystem.setWeather(weatherType);
    
    // 根据天气类型绘制对应效果
    if (weatherType === 'rain') {
        drawRainEffect();
    } else if (weatherType === 'cold' || weatherType === 'snow') {
        // 🟢 [修复] 支持 'snow' 类型，显示下雪效果
        drawSnowEffect();
    } else if (weatherType === 'fog') {
        drawFogEffect();
    } else if (weatherType === 'heat' || weatherType === 'drought') {
        drawHeatEffect();
    }
}

module.exports = {
    initWeatherSystem,
    updateWeatherEffects,
    drawWeatherEffects
};

