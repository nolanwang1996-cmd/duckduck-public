#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
duckduck/tools/levelgen.py

目标：
- 生成更合理的前 30 关（章节式教学编排）
- 30 关后无限生成（带随机扰动，但可复现）
- 输出固定写入项目主目录：duckduck/levels_generated.json

注意：
- 输出字段使用 snake_case（与你现有加载器的 snake_case -> camelCase 映射兼容）
- 金额单位：默认按“元”输出（两位小数）
"""

from __future__ import annotations

import json
import math
import random
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Any, Dict, List, Optional


# ========= 基础配置 =========
DEFAULT_SEED = 20251216
TOTAL_LEVELS = 300  # 你也可以改成更大
DURATION_S = 210    # 稍长于 180s，留出操作与结算余量（仍符合 3min 节奏）
MONEY_DECIMALS = 2  # 输出保留 2 位小数（元）

# 🟢 [单调递增策略] 分阶段最小增长步长
MIN_STEP_EARLY = 0.5  # 31-80关：最小增长 0.5 元
MIN_STEP_LATE = 1.0   # 81+关：最小增长 1.0 元（后期加速）
MAX_STEP = 10.0       # 最大单次增长（防止随机扰动导致突然飙升）

# 重要：输出路径（脚本在 duckduck/tools/ 下）
DUCKDUCK_DIR = Path(__file__).resolve().parents[1]
OUTPUT_PATH = DUCKDUCK_DIR / "levels_generated.json"
OUT_REPORT_PATH = DUCKDUCK_DIR / "report.csv"
UNLOCK_CURVE_PATH = DUCKDUCK_DIR / "unlock_curve.csv"

# ===================== 生成关卡配置 =====================

def generate_sunlight_factor(sunlight_value: int, climate: str) -> float:
    """
    根据阳光滑条的值以及当前气候来计算浮萍生长的影响因子
    """
    sunlight_sensitivity = 1.0
    if climate == "cold":
        sunlight_sensitivity = 0.8  # 冷环境阳光影响减少
    elif climate == "drought":
        sunlight_sensitivity = 0.5  # 干旱环境阳光过多会抑制生长

    return (sunlight_value / 100) * sunlight_sensitivity


@dataclass
class LevelConfig:
    id: int
    environment: Dict[str, Any]
    goal: Dict[str, Any]
    economy: Dict[str, Any]

def generate_level(level_id: int, sunlight_slider_value: int) -> LevelConfig:
    """
    生成关卡配置，包括阳光滑条的影响
    """
    # 随机选择气候
    climates = ["normal", "cold", "drought"]
    climate = random.choice(climates)

    # 基本的浮萍生长速率
    duckweed_growth_base = 0.02

    # 通过阳光滑条值计算浮萍生长的最终影响
    sunlight_factor = generate_sunlight_factor(sunlight_slider_value, climate)
    duckweed_growth = duckweed_growth_base * sunlight_factor

    # 生成目标金钱
    money_goal = round(random.uniform(50, 150), MONEY_DECIMALS)
    time_limit = DURATION_S

    # 经济波动
    market_volatility = random.uniform(0.03, 0.1)

    level_config = LevelConfig(
        id=level_id + 1,  # 关卡ID从1开始
        environment={
            "duckweedGrowth": {"basePerSec": duckweed_growth},
            "climate": climate,
            "sunlightSliderValue": sunlight_slider_value  # 保存阳光滑条值
        },
        goal={
            "value": money_goal,
            "timeLimitSec": time_limit
        },
        economy={
            "marketVolatility": market_volatility
        }
    )

    return level_config

def generate_levels() -> List[LevelConfig]:
    random.seed(DEFAULT_SEED)
    levels = []

    for level_id in range(TOTAL_LEVELS):
        sunlight_slider_value = random.randint(20, 80)  # 随机阳光滑条值
        level_config = generate_level(level_id, sunlight_slider_value)
        levels.append(level_config)

    return levels

# 生成所有关卡
levels = generate_levels()

# 保存生成的关卡配置
with open(OUTPUT_PATH, 'w') as f:
    json.dump([asdict(level) for level in levels], f, ensure_ascii=False, indent=4)

print(f"关卡配置已生成并保存至 {OUTPUT_PATH}")
