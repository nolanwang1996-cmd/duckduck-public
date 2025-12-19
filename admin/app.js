// API 基础 URL
const API_BASE = 'http://localhost:3000/api';

// 全局状态
let ducksConfig = null;
let levelsConfig = null;
let fieldDescriptions = null;
let currentPage = 1;
const LEVELS_PER_PAGE = 10;

// 初始化
document.addEventListener('DOMContentLoaded', async () => {
  await loadFieldDescriptions();
  await loadDucksConfig();
  await loadLevelsConfig();
  setupTabs();
  setupEventListeners();
});

// 加载字段说明
async function loadFieldDescriptions() {
  try {
    const response = await fetch(`${API_BASE}/field-descriptions`);
    fieldDescriptions = await response.json();
  } catch (error) {
    console.error('加载字段说明失败:', error);
    showToast('加载字段说明失败', 'error');
  }
}

// 加载鸭子配置
async function loadDucksConfig() {
  try {
    const response = await fetch(`${API_BASE}/ducks`);
    ducksConfig = await response.json();
    renderDucks();
  } catch (error) {
    console.error('加载鸭子配置失败:', error);
    showToast('加载鸭子配置失败', 'error');
  }
}

// 加载关卡配置
async function loadLevelsConfig() {
  try {
    const response = await fetch(`${API_BASE}/levels`);
    levelsConfig = await response.json();
    renderLevels();
  } catch (error) {
    console.error('加载关卡配置失败:', error);
    showToast('加载关卡配置失败', 'error');
  }
}

// 设置标签页
function setupTabs() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.dataset.tab;
      
      // 更新按钮状态
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      // 更新内容显示
      tabContents.forEach(content => content.classList.remove('active'));
      document.getElementById(`${targetTab}-tab`).classList.add('active');
    });
  });
}

// 设置事件监听
function setupEventListeners() {
  document.getElementById('save-ducks-btn').addEventListener('click', saveDucksConfig);
  document.getElementById('save-levels-btn').addEventListener('click', saveLevelsConfig);
  document.getElementById('prev-page-btn').addEventListener('click', () => changePage(-1));
  document.getElementById('next-page-btn').addEventListener('click', () => changePage(1));
}

// 渲染鸭子列表
function renderDucks() {
  const container = document.getElementById('ducks-list');
  container.innerHTML = '';

  if (!ducksConfig || !ducksConfig.types) {
    container.innerHTML = '<p>暂无鸭子配置</p>';
    return;
  }

  Object.keys(ducksConfig.types).forEach(duckId => {
    const duck = ducksConfig.types[duckId];
    const card = createDuckCard(duckId, duck);
    container.appendChild(card);
  });
}

// 创建鸭子卡片
function createDuckCard(duckId, duck) {
  const card = document.createElement('div');
  card.className = 'duck-card';
  card.dataset.duckId = duckId;

  const header = document.createElement('div');
  header.className = 'duck-header';
  header.innerHTML = `
    <div class="duck-icon">🦆</div>
    <div class="duck-info">
      <h3>${duck.name || duckId}</h3>
      <div class="duck-id">ID: ${duckId}</div>
    </div>
  `;

  const fields = document.createElement('div');
  fields.className = 'duck-fields';

  // 基础字段
  fields.appendChild(createField('id', duck.id, 'duck'));
  fields.appendChild(createField('name', duck.name, 'duck'));
  fields.appendChild(createField('icon', duck.icon, 'duck'));
  fields.appendChild(createField('sprite', duck.sprite, 'duck'));
  fields.appendChild(createField('price', duck.price, 'duck'));

  // 解锁条件
  if (duck.unlock) {
    fields.appendChild(createNestedField('unlock', duck.unlock, 'duck'));
  }

  // 倍率配置
  if (duck.multipliers) {
    fields.appendChild(createNestedField('multipliers', duck.multipliers, 'duck'));
  }

  // 技能列表
  if (duck.skills) {
    fields.appendChild(createArrayField('skills', duck.skills, 'duck'));
  }

  // 性格
  if (duck.personality) {
    fields.appendChild(createNestedField('personality', duck.personality, 'duck'));
  }

  // 社交行为
  if (duck.socialBehavior) {
    fields.appendChild(createNestedField('socialBehavior', duck.socialBehavior, 'duck'));
  }

  // 季节效果
  if (duck.seasonalEffect) {
    fields.appendChild(createNestedField('seasonalEffect', duck.seasonalEffect, 'duck'));
  }

  // 遗传属性
  if (duck.genetics) {
    fields.appendChild(createNestedField('genetics', duck.genetics, 'duck'));
  }

  // 环境抗性
  if (duck.environmentResist) {
    fields.appendChild(createNestedField('environmentResist', duck.environmentResist, 'duck'));
  }

  // 耐寒
  if (duck.coldResist !== undefined) {
    fields.appendChild(createField('coldResist', duck.coldResist, 'duck'));
  }

  card.appendChild(header);
  card.appendChild(fields);

  return card;
}

// 定义气候类型列表
const CLIMATE_TYPES = [
  { value: 'normal', label: '正常 (normal)' },
  { value: 'cold', label: '寒冷 (cold)' },
  { value: 'drought', label: '干旱 (drought)' },
  { value: 'Flooded', label: '洪水 (Flooded)' },
  { value: 'Heatwave', label: '热浪 (Heatwave)' },
  { value: 'Smog', label: '雾霾 (Smog)' },
  { value: 'Autumn', label: '秋季 (Autumn)' },
  { value: 'Breeding', label: '繁殖季 (Breeding)' },
  { value: 'polluted', label: '污染 (polluted)' }
];

// 创建字段输入
function createField(key, value, type) {
  const group = document.createElement('div');
  group.className = 'field-group';

  const label = document.createElement('div');
  label.className = 'field-label';
  
  const desc = getFieldDescription(key, type);
  label.innerHTML = `
    <span class="field-name">${desc.name}:</span>
    <span class="field-desc">${desc.desc}</span>
  `;

  // 🟢 [气候类型下拉] 如果是气候类型字段，使用下拉选择框
  if (key === 'environment.climate' || key === 'climate') {
    const select = document.createElement('select');
    select.className = 'field-input';
    select.dataset.field = key;
    select.dataset.type = type;
    
    // 添加选项
    CLIMATE_TYPES.forEach(climate => {
      const option = document.createElement('option');
      option.value = climate.value;
      option.textContent = climate.label;
      if (value === climate.value) {
        option.selected = true;
      }
      select.appendChild(option);
    });
    
    // 如果当前值不在列表中，添加一个选项
    if (value && !CLIMATE_TYPES.find(c => c.value === value)) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = `${value} (当前值)`;
      option.selected = true;
      select.appendChild(option);
    }
    
    select.addEventListener('change', handleFieldChange);
    group.appendChild(label);
    group.appendChild(select);
    return group;
  }

  const input = document.createElement('input');
  input.className = 'field-input';
  input.dataset.field = key;
  input.dataset.type = type;

  if (typeof value === 'boolean') {
    input.type = 'checkbox';
    input.checked = value;
  } else if (typeof value === 'number') {
    input.type = 'number';
    input.step = value % 1 === 0 ? '1' : '0.01';
    input.value = value;
  } else {
    input.type = 'text';
    input.value = value || '';
  }

  input.addEventListener('change', handleFieldChange);

  group.appendChild(label);
  group.appendChild(input);

  return group;
}

// 创建嵌套对象字段
function createNestedField(key, obj, type) {
  const group = document.createElement('div');
  group.className = 'field-group nested-object';

  const desc = getFieldDescription(key, type);
  const label = document.createElement('div');
  label.className = 'field-label';
  label.innerHTML = `
    <span class="field-name">${desc.name}:</span>
    <span class="field-desc">${desc.desc}</span>
  `;
  group.appendChild(label);

  Object.keys(obj).forEach(subKey => {
    const fullKey = `${key}.${subKey}`;
    const value = obj[subKey];
    
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      group.appendChild(createNestedField(fullKey, value, type));
    } else {
      group.appendChild(createField(fullKey, value, type));
    }
  });

  return group;
}

// 创建数组字段
function createArrayField(key, arr, type) {
  const group = document.createElement('div');
  group.className = 'field-group';

  const desc = getFieldDescription(key, type);
  const label = document.createElement('div');
  label.className = 'field-label';
  label.innerHTML = `
    <span class="field-name">${desc.name}:</span>
    <span class="field-desc">${desc.desc}</span>
  `;
  group.appendChild(label);

  const container = document.createElement('div');
  container.className = 'field-array';
  container.dataset.field = key;
  container.dataset.type = type;

  arr.forEach((item, index) => {
    const itemDiv = document.createElement('div');
    itemDiv.className = 'array-item';
    
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'field-input';
    input.value = item;
    input.dataset.index = index;
    
    const removeBtn = document.createElement('button');
    removeBtn.className = 'btn-remove';
    removeBtn.textContent = '删除';
    removeBtn.addEventListener('click', () => {
      itemDiv.remove();
      updateArrayField(key, container, type);
    });

    input.addEventListener('change', () => updateArrayField(key, container, type));

    itemDiv.appendChild(input);
    itemDiv.appendChild(removeBtn);
    container.appendChild(itemDiv);
  });

  const addBtn = document.createElement('button');
  addBtn.className = 'btn-add';
  addBtn.textContent = '+ 添加项';
  addBtn.addEventListener('click', () => {
    const itemDiv = document.createElement('div');
    itemDiv.className = 'array-item';
    
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'field-input';
    input.value = '';
    input.dataset.index = container.children.length;
    
    const removeBtn = document.createElement('button');
    removeBtn.className = 'btn-remove';
    removeBtn.textContent = '删除';
    removeBtn.addEventListener('click', () => {
      itemDiv.remove();
      updateArrayField(key, container, type);
    });

    input.addEventListener('change', () => updateArrayField(key, container, type));

    itemDiv.appendChild(input);
    itemDiv.appendChild(removeBtn);
    container.appendChild(itemDiv);
    updateArrayField(key, container, type);
  });

  group.appendChild(container);
  group.appendChild(addBtn);

  return group;
}

// 更新数组字段
function updateArrayField(key, container, type) {
  const card = container.closest('.duck-card, .level-card');
  const duckId = card?.dataset.duckId;
  const levelId = card?.dataset.levelId;

  const items = Array.from(container.querySelectorAll('.array-item input'))
    .map(input => input.value)
    .filter(val => val.trim() !== '');

  if (duckId && ducksConfig?.types?.[duckId]) {
    setNestedValue(ducksConfig.types[duckId], key, items);
  } else if (levelId !== undefined && levelsConfig) {
    const level = levelsConfig.find(l => l.id === parseInt(levelId));
    if (level) {
      setNestedValue(level, key, items);
    }
  }
}

// 处理字段变化
function handleFieldChange(e) {
  const input = e.target;
  const field = input.dataset.field;
  const type = input.dataset.type;
  const card = input.closest('.duck-card, .level-card');
  const duckId = card?.dataset.duckId;
  const levelId = card?.dataset.levelId;

  let value;
  if (input.type === 'checkbox') {
    value = input.checked;
  } else if (input.type === 'number') {
    value = input.value === '' ? null : parseFloat(input.value);
    if (isNaN(value)) value = 0;
  } else {
    value = input.value;
    // 尝试解析为数字（如果是纯数字字符串）
    if (value !== '' && !isNaN(value) && !isNaN(parseFloat(value))) {
      const numValue = parseFloat(value);
      if (String(numValue) === value) {
        value = numValue;
      }
    }
  }

  if (duckId && ducksConfig?.types?.[duckId]) {
    setNestedValue(ducksConfig.types[duckId], field, value);
  } else if (levelId !== undefined && levelsConfig) {
    const level = levelsConfig.find(l => l.id === parseInt(levelId));
    if (level) {
      setNestedValue(level, field, value);
    }
  }
}

// 设置嵌套值
function setNestedValue(obj, path, value) {
  const keys = path.split('.');
  let current = obj;
  
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    if (!current[key] || (typeof current[key] !== 'object' && !Array.isArray(current[key]))) {
      current[key] = {};
    }
    current = current[key];
  }
  
  const lastKey = keys[keys.length - 1];
  // 如果原值是数字类型，尝试保持数字类型
  if (typeof current[lastKey] === 'number' && typeof value === 'string' && !isNaN(parseFloat(value))) {
    current[lastKey] = parseFloat(value);
  } else {
    current[lastKey] = value;
  }
}

// 获取字段说明
function getFieldDescription(key, type) {
  if (!fieldDescriptions || !fieldDescriptions[type]) {
    return { name: key, desc: '无说明' };
  }

  const desc = fieldDescriptions[type][key];
  if (desc) {
    return desc;
  }

  // 尝试查找嵌套字段
  const parts = key.split('.');
  if (parts.length > 1) {
    const nestedKey = parts.join('.');
    const nestedDesc = fieldDescriptions[type][nestedKey];
    if (nestedDesc) {
      return nestedDesc;
    }
  }

  return { name: key, desc: '无说明' };
}

// 渲染关卡列表
function renderLevels() {
  const container = document.getElementById('levels-list');
  container.innerHTML = '';

  if (!levelsConfig || !Array.isArray(levelsConfig)) {
    container.innerHTML = '<p>暂无关卡配置</p>';
    return;
  }

  const totalPages = Math.ceil(levelsConfig.length / LEVELS_PER_PAGE);
  const start = (currentPage - 1) * LEVELS_PER_PAGE;
  const end = start + LEVELS_PER_PAGE;
  const pageLevels = levelsConfig.slice(start, end);

  pageLevels.forEach(level => {
    const card = createLevelCard(level);
    container.appendChild(card);
  });

  // 更新分页信息
  document.getElementById('page-info').textContent = `第 ${currentPage} 页，共 ${totalPages} 页`;
  document.getElementById('prev-page-btn').disabled = currentPage === 1;
  document.getElementById('next-page-btn').disabled = currentPage >= totalPages;
}

// 创建关卡卡片
function createLevelCard(level) {
  const card = document.createElement('div');
  card.className = 'level-card';
  card.dataset.levelId = level.id;

  const header = document.createElement('div');
  header.className = 'level-header';
  header.innerHTML = `
    <h3>关卡 ${level.id}${level.name ? ` - ${level.name}` : ''}</h3>
    <div class="level-id">ID: ${level.id}</div>
  `;

  const fields = document.createElement('div');
  fields.className = 'level-fields';

  // 基础字段
  if (level.name) {
    fields.appendChild(createField('name', level.name, 'level'));
  }

  // 环境配置
  if (level.environment) {
    fields.appendChild(createNestedField('environment', level.environment, 'level'));
  }

  // 目标配置
  if (level.goal) {
    fields.appendChild(createNestedField('goal', level.goal, 'level'));
  }

  // 经济配置
  if (level.economy) {
    fields.appendChild(createNestedField('economy', level.economy, 'level'));
  }

  // 商店战术（复杂对象数组，使用 JSON 编辑器）
  if (level.shopTactics) {
    const group = document.createElement('div');
    group.className = 'field-group';
    const desc = getFieldDescription('shopTactics', 'level');
    group.innerHTML = `
      <div class="field-label">
        <span class="field-name">${desc.name}:</span>
        <span class="field-desc">${desc.desc || '本关推荐的战术配置（JSON格式）'}</span>
      </div>
      <textarea class="field-input" data-field="shopTactics" data-type="level" style="min-height: 150px; font-family: monospace;">${JSON.stringify(level.shopTactics, null, 2)}</textarea>
    `;
    const textarea = group.querySelector('textarea');
    textarea.addEventListener('change', function() {
      try {
        const value = JSON.parse(this.value);
        const levelObj = levelsConfig.find(l => l.id === level.id);
        if (levelObj) {
          levelObj.shopTactics = value;
        }
      } catch (e) {
        showToast('JSON格式错误: ' + e.message, 'error');
        this.style.borderColor = '#dc3545';
      }
    });
    textarea.addEventListener('input', function() {
      this.style.borderColor = '#ddd';
    });
    fields.appendChild(group);
  }

  // 事件配置
  if (level.events) {
    fields.appendChild(createNestedField('events', level.events, 'level'));
  }

  card.appendChild(header);
  card.appendChild(fields);

  return card;
}

// 切换页面
function changePage(delta) {
  if (!levelsConfig) return;
  
  const totalPages = Math.ceil(levelsConfig.length / LEVELS_PER_PAGE);
  const newPage = currentPage + delta;
  
  if (newPage >= 1 && newPage <= totalPages) {
    currentPage = newPage;
    renderLevels();
  }
}

// 保存鸭子配置
async function saveDucksConfig() {
  try {
    const response = await fetch(`${API_BASE}/ducks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(ducksConfig)
    });

    const result = await response.json();
    if (result.success) {
      showToast('鸭子配置保存成功！', 'success');
    } else {
      showToast('保存失败: ' + result.error, 'error');
    }
  } catch (error) {
    console.error('保存失败:', error);
    showToast('保存失败: ' + error.message, 'error');
  }
}

// 保存关卡配置
async function saveLevelsConfig() {
  try {
    const response = await fetch(`${API_BASE}/levels`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(levelsConfig)
    });

    const result = await response.json();
    if (result.success) {
      showToast('关卡配置保存成功！', 'success');
    } else {
      showToast('保存失败: ' + result.error, 'error');
    }
  } catch (error) {
    console.error('保存失败:', error);
    showToast('保存失败: ' + error.message, 'error');
  }
}

// 显示提示消息
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;

  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

