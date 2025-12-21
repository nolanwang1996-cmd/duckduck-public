/**
 * 📦 资源管理 (v99.0)
 * 新增：救急饲料图标
 */
const { CLOUD_ROOT, CONF } = require('./config.js');

const AUDIO_SRC = {
    bgm: CLOUD_ROOT + 'audio/bgm.mp3',
    quack: CLOUD_ROOT + 'audio/quack.mp3', 
    btn: CLOUD_ROOT + 'audio/btn.mp3',
    cut: CLOUD_ROOT + 'audio/cut.mp3',
    coin: CLOUD_ROOT + 'audio/coin.mp3'
};

const audioContexts = {};
for (let key in AUDIO_SRC) {
    let ctx = wx.createInnerAudioContext();
    ctx.src = AUDIO_SRC[key];
    if (key === 'bgm' || key === 'quack') { ctx.loop = true; ctx.volume = (key === 'quack') ? 0.4 : 0.6; }
    audioContexts[key] = ctx;
}

const AUDIO = {
    checkBGM: (state) => {
        if (!state || !state.settings) return;
        let shouldPlayBGM = state.settings.bgm && !state.isNight;
        let bgmCtx = audioContexts['bgm'];
        if (shouldPlayBGM) { if (bgmCtx.paused) bgmCtx.play(); } else { if (!bgmCtx.paused) bgmCtx.pause(); }
        let hasDucks = state.ducks && state.ducks.length > 0;
        let shouldPlayQuack = state.settings.bgm && hasDucks;
        let quackCtx = audioContexts['quack'];
        if (shouldPlayQuack) { if (quackCtx.paused) quackCtx.play(); } else { if (!quackCtx.paused) quackCtx.pause(); }
    },
    play: (key) => {
        if (key === 'bgm' || key === 'quack') return;
        try {
            const { state } = require('./model.js'); 
            if (state && state.settings && !state.settings.audio) return;
            if (audioContexts[key]) {
                if (!audioContexts[key].loop) audioContexts[key].seek(0);
                audioContexts[key].play();
            }
        } catch(e) {}
    },
    stop: (key) => { if (audioContexts[key]) audioContexts[key].stop(); }
};

const IMG = {
  icon_net_hand: wx.createImage(),
    bg: wx.createImage(), bg_lobby: wx.createImage(), logo_duck: wx.createImage(), panel_lobby: wx.createImage(),
    btn_start: wx.createImage(), icon_rank: wx.createImage(), icon_guide: wx.createImage(), icon_mail: wx.createImage(),
    avatar: wx.createImage(), btn_coin: wx.createImage(), icon_coin: wx.createImage(), icon_lv: wx.createImage(),
    icon_home: wx.createImage(), icon_duck_male: wx.createImage(), icon_duck_female: wx.createImage(), icon_roast: wx.createImage(),
    btn_sun: wx.createImage(), icon_sun: wx.createImage(), moon: wx.createImage(),
    btn_green: wx.createImage(), btn_blue: wx.createImage(), btn_close: wx.createImage(),
    fail: wx.createImage(), again: wx.createImage(), sickle: wx.createImage(),
    item_seed: wx.createImage(), item_dog: wx.createImage(), item_goose: wx.createImage(), item_potion: wx.createImage(), icon_net: wx.createImage(), icon_firefly: wx.createImage(),
    item_fodder_sos: wx.createImage(), // 🟢 新增救急饲料图标
    duck: wx.createImage(), black_swan: wx.createImage(), 
    duck_sick: wx.createImage(), duck_starve_1: wx.createImage(), duck_starve_2: wx.createImage(), duck_overeat: wx.createImage(),
    skull: wx.createImage(),
    lotus_1: wx.createImage(), lotus_2: wx.createImage(), lotus_3: wx.createImage(), lotus_4: wx.createImage(),
    garbage_1: wx.createImage(), garbage_2: wx.createImage(), chest: wx.createImage(),
    btn_arrow_left: wx.createImage(), btn_arrow_right: wx.createImage(),
    icon_game_club: wx.createImage(),
    duck_green: wx.createImage(),
    start_game: wx.createImage(),
    dog_sit: wx.createImage(), dog_run: wx.createImage(), dog_eat: wx.createImage(), dog_sleep: wx.createImage(),
    dog_leave1: wx.createImage(), dog_leave2: wx.createImage(), dog_leave3: wx.createImage(), dog_bg: wx.createImage(), dog_bowl: wx.createImage(),
    icon_weasel: wx.createImage(), nuke: wx.createImage(),
    icon_harvest_bot: wx.createImage(),
    icon_scarecrow: wx.createImage(),
    icon_fertilizer: wx.createImage(),
    icon_bio_cleaner: wx.createImage(),
    icon_market_card: wx.createImage(),
    icon_ice_pack: wx.createImage(),
    icon_antibiotic: wx.createImage(),
    icon_rejuvenate: wx.createImage(),
    icon_warehouse: wx.createImage(), icon_clipboard: wx.createImage(), icon_bag: wx.createImage(), icon_stewed_goose: wx.createImage(),
    plants: []  // 🟢 [资源重构] plants 仍在使用，保留；ducks_m/ducks_w 已移除（见下方注释）
    // 🟢 [资源重构] 停止使用旧鸭子数组（先注释，确认新鸭生效后再删除图片文件）
    // ducks_m: [], ducks_w: []
};

// 图片源
// 🟢 修复：项目内不存在 images/bg.jpg / btn_start.png / btn_blue.png / again.png / btn_arrow_left.png / btn_arrow_right.png / duck_green.png / dog_bg.png
// 为了避免 ENOENT 噪音 & broken image 崩溃，这里统一指向现有素材（这些旧资源目前也基本不再使用）。
IMG.bg.src = 'images/bg_lobby.jpg'; IMG.bg_lobby.src = 'images/bg_lobby.jpg'; IMG.logo_duck.src = 'images/game_logo.png'; IMG.panel_lobby.src = 'images/panel_lobby.png';
IMG.btn_start.src = 'images/btn_green.png'; IMG.icon_guide.src = 'images/icon_guide.png'; IMG.icon_mail.src = 'images/icon_mail.png';
IMG.avatar.src = 'images/avatar.png'; IMG.btn_coin.src = 'images/btn_coin.png'; IMG.icon_lv.src = 'images/icon_lv.png'; IMG.icon_home.src = 'images/icon_home.png';
// 🟢 [资源重构] icon_coin 和 icon_rank 已移至 images/new/ 加载（见下方）
IMG.icon_duck_male.src = 'images/icon_duck_male.png'; IMG.icon_duck_female.src = 'images/icon_duck_female.png'; IMG.icon_roast.src = 'images/icon_roast.png';
IMG.icon_net_hand.src = 'images/icon_net_hand.png'
IMG.btn_sun.src = 'images/btn_sun.png'; IMG.icon_sun.src = 'images/icon_sun.png'; IMG.moon.src = 'images/moon.png';
IMG.btn_green.src = 'images/btn_green.png'; IMG.btn_blue.src = 'images/btn_green.png'; IMG.btn_close.src = 'images/btn_close.png';
IMG.fail.src = 'images/fail.png'; IMG.again.src = 'images/menu.png'; IMG.sickle.src = 'images/sickle.png';
IMG.item_seed.src = 'images/icon_seed.png'; IMG.item_dog.src = 'images/dog.png'; IMG.item_goose.src = 'images/icon_goose.png'; IMG.item_potion.src = 'images/icon_potion.png'; IMG.icon_net.src = 'images/icon_net.png'; IMG.icon_firefly.src = 'images/icon_firefly.png';
IMG.item_fodder_sos.src = 'images/fodder_sos.png'; // 🟢 确保本地文件名是这个，或者你自己改名
// 🟢 [杜绝老鸭回退] 默认鸭也指向普通鸭素材（仍保留 IMG.duck 作为 fallback）
IMG.duck.src = 'images/duck/duckduck_normal.png'; IMG.black_swan.src = 'images/black_swan.png'; 
IMG.duck_sick.src = 'images/duck_sick.png'; IMG.duck_starve_1.src = 'images/duck_die_1.png'; IMG.duck_starve_2.src = 'images/duck_die_1-2.png'; IMG.duck_overeat.src = 'images/duck_die_4.png';
IMG.skull.src = 'images/skull.png';
IMG.lotus_1.src = 'images/icon_lotus_1.png'; IMG.lotus_2.src = 'images/icon_lotus_2.png'; IMG.lotus_3.src = 'images/icon_lotus_3.png'; IMG.lotus_4.src = 'images/icon_lotus_4.png';
IMG.garbage_1.src = 'images/garbage_1.png'; IMG.garbage_2.src = 'images/garbage_2.png'; IMG.chest.src = 'images/chest.png';
IMG.btn_arrow_left.src = 'images/icon/icon_back.png'; IMG.btn_arrow_right.src = 'images/icon/icon_back.png';
IMG.icon_game_club.src = 'images/icon_game-club.png'; 
IMG.duck_green.src = 'images/duck.png';
IMG.dog_sit.src = 'images/dog_sit.png'; IMG.dog_run.src = 'images/dog_run.png'; IMG.dog_eat.src = 'images/dog_eat.png'; IMG.dog_sleep.src = 'images/dog_sleep.png';
IMG.dog_leave1.src = 'images/dog_leave1.png'; IMG.dog_leave2.src = 'images/dog_leave2.png'; IMG.dog_leave3.src = 'images/dog_leave3.png'; IMG.dog_bg.src = 'images/bg_lobby.jpg'; IMG.dog_bowl.src = 'images/dog_bowl.png';
IMG.icon_weasel.src = 'images/icon_weasel.png'; IMG.nuke.src = 'images/nuke.png';
IMG.icon_warehouse.src = 'images/icon_warehouse.png'; IMG.icon_clipboard.src = 'images/icon_clipboard.png'; IMG.icon_bag.src = 'images/icon_bag.png'; IMG.icon_stewed_goose.src = 'images/icon_stewed_goose.png';
IMG.icon_harvest_bot.src = 'images/icon/icon_harvest_bot.png';
IMG.icon_harvest_bot.onerror = () => console.warn('[ASSET_MISSING]', 'icon_harvest_bot', IMG.icon_harvest_bot.src);
IMG.icon_scarecrow.src = 'images/icon/icon_scarecrow.png';
IMG.icon_scarecrow.onerror = () => console.warn('[ASSET_MISSING]', 'icon_scarecrow', IMG.icon_scarecrow.src);
IMG.icon_fertilizer.src = 'images/icon/icon_fertilizer.png';
IMG.icon_fertilizer.onerror = () => console.warn('[ASSET_MISSING]', 'icon_fertilizer', IMG.icon_fertilizer.src);
IMG.icon_bio_cleaner.src = 'images/icon/icon_bio_cleaner.png';
IMG.icon_bio_cleaner.onerror = () => console.warn('[ASSET_MISSING]', 'icon_bio_cleaner', IMG.icon_bio_cleaner.src);
IMG.icon_market_card.src = 'images/icon/icon_market_card.png';
IMG.icon_market_card.onerror = () => console.warn('[ASSET_MISSING]', 'icon_market_card', IMG.icon_market_card.src);
IMG.icon_ice_pack.src = 'images/icon/icon_ice_pack.png';
IMG.icon_ice_pack.onerror = () => console.warn('[ASSET_MISSING]', 'icon_ice_pack', IMG.icon_ice_pack.src);
IMG.icon_antibiotic.src = 'images/icon/icon_antibiotic.png';
IMG.icon_antibiotic.onerror = () => console.warn('[ASSET_MISSING]', 'icon_antibiotic', IMG.icon_antibiotic.src);
IMG.icon_rejuvenate.src = 'images/icon/icon_rejuvenate.png';
IMG.icon_rejuvenate.onerror = () => console.warn('[ASSET_MISSING]', 'icon_rejuvenate', IMG.icon_rejuvenate.src);
IMG.start_game.src = 'images/start_game.png';
IMG.start_game.onerror = () => console.warn('[ASSET_MISSING]', 'start_game', IMG.start_game.src);
IMG.start_game.onload = () => {}; // console.log('[ASSET_OK]', 'start_game', IMG.start_game.src); // 已禁用，避免刷屏
// 🐟 Level 6: 变异生态系统素材
IMG.fish_fry = wx.createImage(); IMG.fish_adult = wx.createImage(); IMG.fish_monster = wx.createImage();
IMG.toxic_poop = wx.createImage(); IMG.fishing_rod = wx.createImage(); IMG.hook = wx.createImage();
IMG.plant_p = wx.createImage();  // 紫色变异浮萍
IMG.fish_fry.src = 'images/fish_fry.png'; IMG.fish_adult.src = 'images/fish_adult.png'; IMG.fish_monster.src = 'images/fish_monster.png';
IMG.toxic_poop.src = 'images/toxic_poop.png'; IMG.fishing_rod.src = 'images/fishing_rod.png'; IMG.hook.src = 'images/hook.png';
IMG.plant_p.src = 'images/plant_p.png';

// 🟢 [资源重构] plants 仍需加载（Plant.draw 在使用），ducks_m/ducks_w 已移除
for (let i = 1; i <= 4; i++) { let p = wx.createImage(); p.src = `images/plant${i}.png`; IMG.plants.push(p); }
// 🟢 [资源重构] 停止加载旧鸭子数组（先注释，确认新鸭生效后再删除图片文件）
// const MAX_ASSET_LEVEL = 6; 
// for (let i = 1; i <= MAX_ASSET_LEVEL; i++) { let m = wx.createImage(); m.src = `images/m_duck_lv${i}.png`; IMG.ducks_m[i] = m; let w = wx.createImage(); w.src = `images/w_duck_lv${i}.png`; IMG.ducks_w[i] = w; }

// 🟢 [资源重构] 旧鸭子资源已移至 duckSprites 对象（见下方）

// 🟢 [水面游泳感] 预加载水波纹资源
IMG.ripple_soft = wx.createImage();
IMG.ripple_soft.src = 'images/fx/ripple_soft.png';
IMG.ripple_soft.onerror = () => console.warn('[资源] 加载失败: images/fx/ripple_soft.png (将使用占位绘制)');

// 🟢 [资源重构] 水面背景（正常状态使用本地，其他状态从云端加载）
IMG.pond_normal = wx.createImage();
IMG.pond_normal.src = 'images/pond/pond_water_normal.png';
IMG.pond_normal.onerror = () => console.warn('[ASSET_MISSING]', 'pond_normal', 'images/pond/pond_water_normal.png');
IMG.pond_normal.onload = () => {}; // console.log('[ASSET_OK]', 'pond_normal', IMG.pond_normal.src); // 已禁用，避免刷屏

// 🟢 [云端背景] 非正常状态的背景从云端加载
const CLOUD_POND_BASE = CLOUD_ROOT + 'images/pond/';
const cloudPondStates = {
    'drought': 'pond_water_drought.jpg',
    'frozen': 'pond_water_frozen.jpg',
    'polluted': 'pond_water_polluted.jpg',
    'Flooded': 'pond_water_Flooded.jpg',
    'Heatwave': 'pond_water_Heatwave.jpg',
    'Smog': 'pond_water_Smog.jpg',
    'Autumn': 'pond_water_Autumn.jpg',
    'Breeding': 'pond_water_Breeding.jpg'
};

// 创建云端背景图片对象（延迟加载）
IMG.pond_cloud = {};
for (let state in cloudPondStates) {
    IMG.pond_cloud[state] = wx.createImage();
    IMG.pond_cloud[state].src = CLOUD_POND_BASE + cloudPondStates[state];
    IMG.pond_cloud[state].onerror = () => console.warn('[ASSET_MISSING]', `pond_cloud.${state}`, IMG.pond_cloud[state].src);
    IMG.pond_cloud[state].onload = () => {}; // console.log('[ASSET_OK]', `pond_cloud.${state}`, IMG.pond_cloud[state].src); // 已禁用，避免刷屏
}

// 🟢 [兼容性] 保留旧的引用（指向云端图片）
IMG.pond_drought = IMG.pond_cloud['drought'];
IMG.pond_frozen = IMG.pond_cloud['frozen'];
IMG.pond_polluted = IMG.pond_cloud['polluted'];

// 🟢 [资源重构] 天气覆盖层（从 images/weather/ 加载）
IMG.overlay_rain = wx.createImage();
IMG.overlay_snow = wx.createImage();
IMG.overlay_fog = wx.createImage();
IMG.overlay_heat = wx.createImage();
IMG.overlay_rain.src = 'images/weather/overlay_rain.png';
IMG.overlay_snow.src = 'images/weather/overlay_snow.png';
IMG.overlay_fog.src = 'images/weather/overlay_fog.png';
IMG.overlay_heat.src = 'images/weather/overlay_heat.png';
IMG.overlay_rain.onerror = () => console.warn('[ASSET_MISSING]', 'overlay_rain', 'images/weather/overlay_rain.png');
IMG.overlay_snow.onerror = () => console.warn('[ASSET_MISSING]', 'overlay_snow', 'images/weather/overlay_snow.png');
IMG.overlay_fog.onerror = () => console.warn('[ASSET_MISSING]', 'overlay_fog', 'images/weather/overlay_fog.png');
IMG.overlay_heat.onerror = () => console.warn('[ASSET_MISSING]', 'overlay_heat', 'images/weather/overlay_heat.png');
IMG.overlay_rain.onload = () => {}; // console.log('[ASSET_OK]', 'overlay_rain', IMG.overlay_rain.src); // 已禁用，避免刷屏
IMG.overlay_snow.onload = () => {}; // console.log('[ASSET_OK]', 'overlay_snow', IMG.overlay_snow.src); // 已禁用，避免刷屏
IMG.overlay_fog.onload = () => {}; // console.log('[ASSET_OK]', 'overlay_fog', IMG.overlay_fog.src); // 已禁用，避免刷屏
IMG.overlay_heat.onload = () => {}; // console.log('[ASSET_OK]', 'overlay_heat', IMG.overlay_heat.src); // 已禁用，避免刷屏

// 🟢 [清理] 项目中不存在 images/ui/ 目录，移除这批预加载避免刷 ENOENT
// （统一使用 images/icon/ 下的 icon_*，以及本文件后续的 HUD 图标资源）

// 🟢 [资源重构] 新鸭素材已移至 duckSprites 对象（见下方）

// 🟢 [资源重构] 新鸭子 sprite 映射（统一从 images/duck/ 加载，使用 duckSprites 对象）
IMG.duckSprites = {};
const duckSpriteMap = {
    // 🟢 normal 使用独立的 normal 素材
    normal: 'images/duck/duckduck_normal.png',
    cleaner: 'images/duck/duckduck_Cleaner.png',  // 🟢 磁铁鸭（复用清洁鸭图片）
    golden: 'images/duck/duckduck_Golden.png',
    cold_resistant: 'images/duck/duckduck_Cold.png',
    night: 'images/duck/duckduck_Night.png',
    diet: 'images/duck/duckduck_diet.png',
    lantern: 'images/duck/duckduck_lantern.png',  // 🟢 灯笼鸭
    alchemist: 'images/duck/duckduck_alchemist.png',  // 🟢 炼金鸭
    medic: 'images/duck/duckduck_medic.png',  // 🟢 医生鸭
    breeder: 'images/duck/duckduck_Breeder.png',
    gambler: 'images/duck/duckduck_Gambler.png',
    elder: 'images/duck/duckduck_Elder.png'
};

// 🟢 [批次2] 统一 sprite 路径：从 ducks.json/CONF.DUCK_TYPES 自动补全所有鸭子的 sprite
// - 这样新增 duck_* 也不会回退到老鸭（IMG.duck）
try {
    const allTypes = (CONF && CONF.DUCK_TYPES) ? CONF.DUCK_TYPES : {};
    Object.keys(allTypes).forEach((typeId) => {
        const sp = allTypes[typeId] && allTypes[typeId].sprite;
        if (sp && !duckSpriteMap[typeId]) {
            duckSpriteMap[typeId] = sp;
        }
    });
} catch (e) {
    // ignore
}
for (let key in duckSpriteMap) {
    IMG.duckSprites[key] = wx.createImage();
    IMG.duckSprites[key].src = duckSpriteMap[key];
    IMG.duckSprites[key].onerror = () => console.warn('[ASSET_MISSING]', `duckSprites.${key}`, duckSpriteMap[key]);
    IMG.duckSprites[key].onload = () => {}; // console.log('[ASSET_OK]', `duckSprites.${key}`, IMG.duckSprites[key].src); // 已禁用，避免刷屏
}

// 🟢 [资源重构] HUD图标（从 images/icon/ 加载）
// coin/target（icon_coin 和 icon_rank 已在上面定义，这里只更新路径）
IMG.icon_coin.src = 'images/icon/icon_coin.png';
IMG.icon_target = wx.createImage(); IMG.icon_target.src = 'images/icon/icon_target.png';
// 右侧菜单
IMG.icon_barn = wx.createImage(); IMG.icon_barn.src = 'images/icon/icon_barn.png';
IMG.icon_shop = wx.createImage(); IMG.icon_shop.src = 'images/icon/icon_shop.png';
IMG.icon_warehouse = wx.createImage(); IMG.icon_warehouse.src = 'images/icon/icon_warehouse.png';
IMG.icon_quest = wx.createImage(); IMG.icon_quest.src = 'images/icon/icon_quest.png';
IMG.icon_pause = wx.createImage(); IMG.icon_pause.src = 'images/icon/icon_pause.png';
IMG.icon_settings = wx.createImage(); IMG.icon_settings.src = 'images/icon/icon_settings.png';
// 底部状态
IMG.icon_density = wx.createImage(); IMG.icon_density.src = 'images/icon/icon_density.png';
IMG.icon_overflow = wx.createImage(); IMG.icon_overflow.src = 'images/icon/icon_overflow.png';
IMG.icon_warning = wx.createImage(); IMG.icon_warning.src = 'images/icon/icon_warning.png';
// 环境
IMG.icon_day = wx.createImage(); IMG.icon_day.src = 'images/icon/icon_day.png';
IMG.icon_night = wx.createImage(); IMG.icon_night.src = 'images/icon/icon_night.png';
IMG.icon_cold = wx.createImage(); IMG.icon_cold.src = 'images/icon/icon_cold.png';
IMG.icon_heat = wx.createImage(); IMG.icon_heat.src = 'images/icon/icon_heat.png';
IMG.icon_fog = wx.createImage(); IMG.icon_fog.src = 'images/icon/icon_fog.png';
IMG.icon_polluted = wx.createImage(); IMG.icon_polluted.src = 'images/icon/icon_polluted.png';
// 市场
IMG.icon_market_up = wx.createImage(); IMG.icon_market_up.src = 'images/icon/icon_market_up.png';
IMG.icon_market_down = wx.createImage(); IMG.icon_market_down.src = 'images/icon/icon_market_down.png';
IMG.icon_market_flat = wx.createImage(); IMG.icon_market_flat.src = 'images/icon/icon_market_flat.png';
// 通用
IMG.icon_refresh = wx.createImage(); IMG.icon_refresh.src = 'images/icon/icon_refresh.png';
IMG.icon_back = wx.createImage(); IMG.icon_back.src = 'images/icon/icon_back.png';
IMG.icon_close = wx.createImage(); IMG.icon_close.src = 'images/icon/icon_close.png';
IMG.icon_rank.src = 'images/icon/icon_rank.png';
// 🟢 鸭蛋图标
IMG.icon_egg = wx.createImage(); IMG.icon_egg.src = 'images/icon/egg.png';
IMG.icon_g_egg = wx.createImage(); IMG.icon_g_egg.src = 'images/icon/g_egg.png';
// 添加资源自检（icon_coin 和 icon_rank 已经在 IMG 对象中定义，其他需要先创建）
const hudIcons = ['icon_target', 'icon_barn', 'icon_shop', 'icon_quest', 'icon_pause', 'icon_settings',
    'icon_density', 'icon_overflow', 'icon_warning', 'icon_day', 'icon_night', 'icon_cold', 'icon_heat', 'icon_fog',
    'icon_polluted', 'icon_market_up', 'icon_market_down', 'icon_market_flat', 'icon_refresh', 'icon_back', 'icon_close', 'icon_egg', 'icon_g_egg'];
// icon_coin 和 icon_rank 单独处理
IMG.icon_coin.onerror = () => console.warn('[ASSET_MISSING]', 'icon_coin', IMG.icon_coin.src);
IMG.icon_coin.onload = () => {}; // console.log('[ASSET_OK]', 'icon_coin', IMG.icon_coin.src); // 已禁用，避免刷屏
IMG.icon_rank.onerror = () => console.warn('[ASSET_MISSING]', 'icon_rank', IMG.icon_rank.src);
IMG.icon_rank.onload = () => {}; // console.log('[ASSET_OK]', 'icon_rank', IMG.icon_rank.src); // 已禁用，避免刷屏
hudIcons.forEach(name => {
    if (IMG[name]) {
        IMG[name].onerror = () => console.warn('[ASSET_MISSING]', name, IMG[name].src);
        IMG[name].onload = () => {}; // console.log('[ASSET_OK]', name, IMG[name].src); // 已禁用，避免刷屏
    }
});
// 鸭蛋图标自检
IMG.icon_egg.onerror = () => console.warn('[ASSET_MISSING]', 'icon_egg', IMG.icon_egg.src);
IMG.icon_egg.onload = () => {}; // console.log('[ASSET_OK]', 'icon_egg', IMG.icon_egg.src); // 已禁用，避免刷屏
IMG.icon_g_egg.onerror = () => console.warn('[ASSET_MISSING]', 'icon_g_egg', IMG.icon_g_egg.src);
IMG.icon_g_egg.onload = () => {}; // console.log('[ASSET_OK]', 'icon_g_egg', IMG.icon_g_egg.src); // 已禁用，避免刷屏

// 🟢 [资源重构] 鸭子状态覆盖（从 images/duck_status/ 加载）
IMG.duck_status_cold = wx.createImage(); IMG.duck_status_cold.src = 'images/duck_status/duck_status_cold.png';
IMG.duck_status_night = wx.createImage(); IMG.duck_status_night.src = 'images/duck_status/duck_status_night.png';
IMG.duck_status_old = wx.createImage(); IMG.duck_status_old.src = 'images/duck_status/duck_status_old.png';
IMG.duck_status_prime = wx.createImage(); IMG.duck_status_prime.src = 'images/duck_status/duck_status_prime.png';
IMG.duck_status_cold.onerror = () => console.warn('[ASSET_MISSING]', 'duck_status_cold', 'images/duck_status/duck_status_cold.png');
IMG.duck_status_night.onerror = () => console.warn('[ASSET_MISSING]', 'duck_status_night', 'images/duck_status/duck_status_night.png');
IMG.duck_status_old.onerror = () => console.warn('[ASSET_MISSING]', 'duck_status_old', 'images/duck_status/duck_status_old.png');
IMG.duck_status_prime.onerror = () => console.warn('[ASSET_MISSING]', 'duck_status_prime', 'images/duck_status/duck_status_prime.png');
IMG.duck_status_cold.onload = () => {}; // console.log('[ASSET_OK]', 'duck_status_cold', IMG.duck_status_cold.src); // 已禁用，避免刷屏
IMG.duck_status_night.onload = () => {}; // console.log('[ASSET_OK]', 'duck_status_night', IMG.duck_status_night.src); // 已禁用，避免刷屏
IMG.duck_status_old.onload = () => {}; // console.log('[ASSET_OK]', 'duck_status_old', IMG.duck_status_old.src); // 已禁用，避免刷屏
IMG.duck_status_prime.onload = () => {}; // console.log('[ASSET_OK]', 'duck_status_prime', IMG.duck_status_prime.src); // 已禁用，避免刷屏

// 🟢 [资源重构] 浮萍密度图（统一从 images/new/ 加载）
IMG.duckweed_normal = wx.createImage(); IMG.duckweed_normal.src = 'images/new/duckweed_normal.png';
IMG.duckweed_dense = wx.createImage(); IMG.duckweed_dense.src = 'images/new/duckweed_dense.png';
IMG.duckweed_overflow = wx.createImage(); IMG.duckweed_overflow.src = 'images/new/duckweed_overflow.png';
IMG.duckweed_normal.onerror = () => console.warn('[ASSET_MISSING]', 'duckweed_normal', 'images/new/duckweed_normal.png');
IMG.duckweed_dense.onerror = () => console.warn('[ASSET_MISSING]', 'duckweed_dense', 'images/new/duckweed_dense.png');
IMG.duckweed_overflow.onerror = () => console.warn('[ASSET_MISSING]', 'duckweed_overflow', 'images/new/duckweed_overflow.png');
IMG.duckweed_normal.onload = () => {}; // console.log('[ASSET_OK]', 'duckweed_normal', IMG.duckweed_normal.src); // 已禁用，避免刷屏
IMG.duckweed_dense.onload = () => {}; // console.log('[ASSET_OK]', 'duckweed_dense', IMG.duckweed_dense.src); // 已禁用，避免刷屏
IMG.duckweed_overflow.onload = () => {}; // console.log('[ASSET_OK]', 'duckweed_overflow', IMG.duckweed_overflow.src); // 已禁用，避免刷屏

CONF.SHOP_ITEMS[0].icon = IMG.icon_firefly;
CONF.SHOP_ITEMS[1].icon = IMG.item_potion;
CONF.SHOP_ITEMS[2].icon = IMG.item_goose;
CONF.SHOP_ITEMS[3].icon = IMG.item_dog; 
CONF.SHOP_ITEMS[4].icon = IMG.item_seed;
CONF.SHOP_ITEMS[5].icon = IMG.icon_weasel; 
CONF.SHOP_ITEMS[6].icon = IMG.icon_net;
CONF.SHOP_ITEMS[7].icon = IMG.nuke;

if(IMG.icon_net) CONF.SHOP_ITEMS[6].icon = IMG.icon_net; 
CONF.SHOP_ITEMS[5].icon = IMG.icon_net;

// 🟢 [需求6] 初始化新道具配置系统的图标
const { initItemIcons } = require('./config_items.js');
initItemIcons(IMG); 

/**
 * 🟢 [云端背景] 统一的池塘背景获取函数
 * 根据环境状态返回对应的背景图片（正常状态使用本地，其他状态使用云端）
 * @param {Object} env - 环境状态对象 {weather, water, pondState}
 * @returns {Image} 背景图片对象
 */
function getPondBackgroundImage(env = {}) {
    // 🟢 [调试] 输出传入的环境参数
    if (!env._debugLogged) {
        console.log(`[getPondBackgroundImage] env.pondBackground = "${env.pondBackground}"`, env);
        console.log(`[getPondBackgroundImage] 可用的背景类型:`, Object.keys(IMG.pond_cloud));
        env._debugLogged = true;
    }
    
    // 🟢 [背景系统] 优先使用独立配置的 pondBackground
    if (env.pondBackground && env.pondBackground !== 'normal') {
        // 🟢 [修复] 检查图片对象是否存在
        const cloudImg = IMG.pond_cloud[env.pondBackground];
        if (!cloudImg) {
            // 🟢 [调试] 如果图片对象不存在，输出详细信息
            const errorKey = `bg_missing_${env.pondBackground}`;
            const globalStore = typeof global !== 'undefined' ? global : (typeof window !== 'undefined' ? window : {});
            if (!globalStore[errorKey]) {
                console.warn(`[背景] ❌ 背景类型 "${env.pondBackground}" 的图片对象不存在`);
                console.warn(`[背景] 可用的背景类型:`, Object.keys(IMG.pond_cloud));
                console.warn(`[背景] env对象:`, env);
                globalStore[errorKey] = true;
            }
        } else {
            // 🟢 [修复] 即使图片未完全加载，也尝试使用（避免回退到normal）
            // 如果图片加载失败，会在 onerror 中记录，但这里先尝试使用
            if (cloudImg.complete) {
                if (!cloudImg._logged) {
                    console.log(`[背景] ✅ 使用独立配置背景: ${env.pondBackground} (已加载完成)`);
                    cloudImg._logged = true;
                }
                return cloudImg;
            } else if (cloudImg.src && cloudImg.naturalWidth > 0) {
                // 图片已开始加载且有尺寸
                if (!cloudImg._logged) {
                    console.log(`[背景] ⚠️ 使用未完全加载的背景: ${env.pondBackground} (尺寸: ${cloudImg.naturalWidth}x${cloudImg.naturalHeight})`);
                    cloudImg._logged = true;
                }
                return cloudImg;
            } else if (cloudImg.src) {
                // 🟢 [修复] 图片对象存在且有src，即使还没开始加载，也返回它
                // 这样浏览器会继续加载，下次调用时可能已经加载完成
                if (!cloudImg._waiting) {
                    console.log(`[背景] ⏳ 背景图片 ${env.pondBackground} 正在加载中 (src: ${cloudImg.src})，等待...`);
                    cloudImg._waiting = true;
                }
                // 🟢 [修复] 即使图片未加载完成，也返回它（让浏览器继续加载）
                // 这样下次调用时可能已经加载完成
                return cloudImg;
            } else {
                // 图片对象存在但没有src，可能是初始化问题
                if (!cloudImg._errorLogged) {
                    console.warn(`[背景] ⚠️ 背景图片 ${env.pondBackground} 对象存在但没有src`);
                    cloudImg._errorLogged = true;
                }
            }
        }
    }
    
    // 兼容旧系统：优先检查 pondState（新系统）
    if (env.pondState && env.pondState !== 'normal') {
        const cloudImg = IMG.pond_cloud[env.pondState];
        if (cloudImg && cloudImg.complete) return cloudImg;
    }
    
    // 兼容旧系统：water 和 weather
    if (env.water === 'polluted') {
        const cloudImg = IMG.pond_cloud['polluted'];
        if (cloudImg && cloudImg.complete) return cloudImg;
    }
    
    // 🟢 [气候系统] 向后兼容：从 weather 推导背景
    // 气候类型映射：cold -> frozen, 其他直接使用
    const climateMap = {
        'cold': 'frozen',  // cold 气候使用 frozen 背景
        'drought': 'drought',
        'Flooded': 'Flooded',
        'Heatwave': 'Heatwave',
        'Smog': 'Smog',
        'Autumn': 'Autumn',
        'Breeding': 'Breeding',
        'polluted': 'polluted'
    };
    
    // 检查 weather 字段（向后兼容）
    if (env.weather && env.weather !== 'normal') {
        const climateKey = climateMap[env.weather] || env.weather;
        const cloudImg = IMG.pond_cloud[climateKey];
        if (cloudImg) {
            // 🟢 [优化] 如果图片已加载完成，直接返回；如果未完成但已开始加载，也尝试使用（避免等待）
            if (cloudImg.complete) {
                // 只在第一次使用时输出日志，避免每帧都输出
                if (!cloudImg._logged) {
                    console.log(`[背景] ✅ 使用气候背景（向后兼容）: ${env.weather} -> ${climateKey}`);
                    cloudImg._logged = true;
                }
                return cloudImg;
            } else if (cloudImg.src && cloudImg.naturalWidth > 0) {
                // 图片已开始加载且有尺寸，可以使用
                // 只在第一次使用时输出日志
                if (!cloudImg._logged) {
                    console.log(`[背景] ⚠️ 使用未完全加载的气候背景: ${env.weather} -> ${climateKey}`);
                    cloudImg._logged = true;
                }
                return cloudImg;
            } else {
                // 只在第一次等待时输出日志
                if (!cloudImg._waiting) {
                    console.log(`[背景] ⏳ 气候类型 ${env.weather} -> ${climateKey}, 图片未加载，等待中...`);
                    cloudImg._waiting = true;
                }
            }
        } else {
            // 只在第一次错误时输出警告
            const errorKey = `bg_error_${env.weather}_${climateKey}`;
            const globalStore = typeof global !== 'undefined' ? global : (typeof window !== 'undefined' ? window : {});
            if (!globalStore[errorKey]) {
                console.warn(`[背景] ❌ 气候类型 ${env.weather} -> ${climateKey} 的图片不存在`);
                globalStore[errorKey] = true;
            }
        }
    }
    
    // 兼容旧系统：heat 映射到 Heatwave 或 drought
    if (env.weather === 'heat') {
        const cloudImg = IMG.pond_cloud['Heatwave'] || IMG.pond_cloud['drought'];
        if (cloudImg && cloudImg.complete) return cloudImg;
    }
    
    // 默认返回正常状态（本地图片）
    if (IMG.pond_normal && IMG.pond_normal.complete) return IMG.pond_normal;
    
    // 回退
    return (IMG.bg_lobby && IMG.bg_lobby.complete) ? IMG.bg_lobby : null;
}

module.exports = { IMG, AUDIO, getPondBackgroundImage };
