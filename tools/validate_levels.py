import json
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]  # duckduck/
LEVELS_PATH = ROOT_DIR / "levels_generated.json"
DUCKS_PATH = ROOT_DIR / "data" / "ducks.json"
UNLOCK_CURVE_PATH = ROOT_DIR / "docs" / "unlock_curve.json"


def load_expected_unlock_curve():
    """从单一真理源 docs/unlock_curve.json 加载期望解锁曲线"""
    if not UNLOCK_CURVE_PATH.exists():
        raise FileNotFoundError(f"unlock_curve.json not found at {UNLOCK_CURVE_PATH}")
    data = json.loads(UNLOCK_CURVE_PATH.read_text(encoding="utf-8"))
    points = data.get("points", {})
    curve = {int(k): v for k, v in points.items()}
    total = int(data.get("total_unlocks", 0))
    max_level = int(data.get("range", [0, 0])[1])
    return curve, total, max_level


def validate_unlock_curve(levels, expected_curve, expected_total, expected_max_level):
    errs = []

    # 1) 统计实际 unlock 分布
    actual_by_level = {}
    actual_all = []

    for lv in levels:
        idx = int(lv.get("id", 0))
        unlocks = lv.get("unlock_ducks", [])
        if unlocks is None:
            unlocks = []
        if not isinstance(unlocks, list):
            errs.append(f"[id={idx}] unlock_ducks 不是 list，而是 {type(unlocks).__name__}")
            continue

        # 确保都是字符串
        bad = [u for u in unlocks if not isinstance(u, str)]
        if bad:
            errs.append(f"[id={idx}] unlock_ducks 包含非字符串：{bad}")

        if unlocks:
            actual_by_level[idx] = unlocks
            actual_all.extend(unlocks)

            # 规则：max_level 关后不应再解锁（如你未来想继续扩展再改这里）
            if idx > expected_max_level:
                errs.append(f"[id={idx}] {expected_max_level}关后不应解锁，但发现 unlock_ducks={unlocks}")

    # 2) 总数必须等于 expected_total
    if len(actual_all) != expected_total:
        errs.append(f"解锁总数不等于 {expected_total}：实际 {len(actual_all)}，解锁列表={actual_all}")

    # 3) 不允许重复解锁同一 id（同一文件内）
    dups = sorted({x for x in actual_all if actual_all.count(x) > 1})
    if dups:
        errs.append(f"存在重复解锁的 duckId：{dups}")

    # 4) 每个期望关卡点必须完全匹配（顺序不强制，但内容必须一致）
    for lvl, expected_ids in expected_curve.items():
        got = actual_by_level.get(lvl, [])
        if sorted(got) != sorted(expected_ids):
            errs.append(f"[Level {lvl}] unlock_ducks 不匹配：期望 {expected_ids}，实际 {got}")

    # 5) 不允许出现"未在期望表里"的解锁关卡点（1–max_level 内）
    for lvl, got in actual_by_level.items():
        if lvl <= expected_max_level and lvl not in expected_curve:
            errs.append(f"[Level {lvl}] 出现未定义的解锁点：{got}")

    # 6) 输出一段摘要方便你看
    print("=== Unlock Curve Regression ===")
    print(f"unlock levels count: {len(actual_by_level)}")
    print(f"unlock total: {len(actual_all)} (expected {expected_total})")
    if actual_by_level:
        head = sorted(actual_by_level.items())[:10]
        print("first unlock points:", head)

    return errs


def load_duck_ids():
    """读取 ducks.json 中的所有 duckId"""
    if not DUCKS_PATH.exists():
        raise FileNotFoundError(f"ducks.json not found at {DUCKS_PATH}")

    data = json.loads(DUCKS_PATH.read_text(encoding="utf-8"))

    # 兼容结构：{"types": {...}} 或直接 {...}
    if "types" in data and isinstance(data["types"], dict):
        duck_ids = set(data["types"].keys())
    elif isinstance(data, dict):
        duck_ids = set(data.keys())
    else:
        raise ValueError("ducks.json 结构不合法，无法解析 duck ids")

    return duck_ids


def load_ducks_manifest():
    """读取 ducks.json 的完整 manifest（包含 sprite 等信息）"""
    data = json.loads(DUCKS_PATH.read_text(encoding="utf-8"))
    if "types" in data and isinstance(data["types"], dict):
        types = data["types"]
    elif isinstance(data, dict):
        types = data
    else:
        raise ValueError("ducks.json 结构不合法，无法解析 manifest")
    return types


def validate_unlocked_ducks_exist(levels):
    """校验 unlock_ducks 中的每个 duckId 都真实存在于 ducks.json"""
    errs = []

    duck_ids = load_duck_ids()

    referenced = set()
    for lv in levels:
        idx = int(lv.get("id", 0))
        unlocks = lv.get("unlock_ducks", []) or []

        for duck_id in unlocks:
            referenced.add(duck_id)
            if duck_id not in duck_ids:
                errs.append(
                    f"[Level {idx}] unlock_ducks 引用了不存在的 duckId: '{duck_id}'"
                )

    print("=== Duck Asset Cross Check ===")
    print(f"referenced duck ids: {len(referenced)}")
    print(f"available duck ids: {len(duck_ids)}")

    # 可选：提示哪些鸭子从未被解锁（信息级，不报错）
    never_unlocked = sorted(duck_ids - referenced)
    if never_unlocked:
        print(f"info: 未在 1–120 解锁曲线中使用的鸭子数: {len(never_unlocked)}")

    return errs


def validate_duck_sprites_exist():
    """校验 ducks.json 中所有鸭子的 sprite 文件是否存在"""
    errs = []
    types = load_ducks_manifest()

    missing = []
    bad = []

    for duck_id, cfg in types.items():
        sprite = None
        if isinstance(cfg, dict):
            sprite = cfg.get("sprite")

        if not sprite:
            # 没配 sprite 也要报：否则运行期一定找不到
            missing.append(duck_id)
            continue

        # sprite 通常是 "images/duck/xxx.png" 这种相对路径
        sprite_path = ROOT_DIR / sprite
        if not sprite_path.exists():
            bad.append((duck_id, sprite, str(sprite_path)))

    print("=== Duck Sprite Check ===")
    print(f"total ducks: {len(types)}")
    print(f"missing sprite field: {len(missing)}")
    print(f"missing sprite file: {len(bad)}")

    if missing:
        errs.append(f"以下 duck 未配置 sprite 字段：{missing[:20]}{'...' if len(missing)>20 else ''}")
    for duck_id, sprite, abs_path in bad[:50]:
        errs.append(f"duck '{duck_id}' sprite 文件不存在：sprite='{sprite}' abs='{abs_path}'")
    if len(bad) > 50:
        errs.append(f"sprite 文件不存在条目过多：{len(bad)} 条（仅显示前50）")

    return errs


def validate_unlock_cadence(expected_curve):
    """检查 1–120 的解锁间隔（防止解锁太密/太稀）"""
    errs = []

    points = sorted(expected_curve.keys())
    # 目标：平均 3–4 关一次；允许极少数例外，但不允许连续 >10 关没解锁
    # 注意：50->61 (11) 和 100->110 (10) 是章节边界，允许稍大间隔
    MAX_GAP = 12  # 允许章节边界有更大间隔
    SOFT_MAX_GAP = 6

    gaps = []
    for a, b in zip(points, points[1:]):
        gaps.append(b - a)

    max_gap = max(gaps) if gaps else 0
    big = [(points[i], points[i+1], gaps[i]) for i in range(len(gaps)) if gaps[i] > SOFT_MAX_GAP]

    print("=== Unlock Cadence Check ===")
    print(f"unlock points: {len(points)}")
    print(f"max gap: {max_gap}")
    if big:
        print("big gaps (soft>6):", big[:10])

    # 硬性：不允许超过 MAX_GAP
    for l1, l2, g in big:
        if g > MAX_GAP:
            errs.append(f"解锁间隔过大：Level {l1} -> {l2} gap={g}（硬阈值 {MAX_GAP}）")

    return errs


def report_tutorial_coverage(levels, expected_curve):
    """前30关教学覆盖率报告（features ↔ 解锁点对齐）"""
    warns = []

    # 期望 feature 覆盖（你可以按实际再加）
    expected_features = {
        "tutorial_basic",
        "tutorial_night",
        "tutorial_cold",
        "tutorial_restriction",
    }

    seen = {k: 0 for k in expected_features}
    feature_by_level = {}

    for lv in levels:
        idx = int(lv.get("id", 0))
        if idx < 1 or idx > 30:
            continue
        feats = lv.get("features", []) or []
        if not isinstance(feats, list):
            feats = []
        feature_by_level[idx] = feats
        for f in feats:
            if f in seen:
                seen[f] += 1

    print("=== Tutorial Coverage Report (1–30) ===")
    for k in sorted(expected_features):
        print(f"{k}: {seen[k]} levels")

    missing = [k for k, c in seen.items() if c == 0]
    if missing:
        warns.append(f"教学 features 在 1–30 缺失：{missing}")

    # 对齐告警：tutorial_night 章节附近应出现 night/nightguard 解锁
    # 只做软告警：你以后调整也不会卡死
    unlock_points = expected_curve

    def find_nearest_unlock(level, target_ids):
        best = None
        for lv, ids in unlock_points.items():
            if any(t in ids for t in target_ids):
                d = abs(lv - level)
                if best is None or d < best[0]:
                    best = (d, lv, ids)
        return best

    # 找出所有带 tutorial_night 的关卡，检查离 night/nightguard 解锁是否太远
    for lvl, feats in feature_by_level.items():
        if "tutorial_night" in feats:
            near = find_nearest_unlock(lvl, ["night", "nightguard"])
            if near and near[0] > 6:
                warns.append(f"[Level {lvl}] tutorial_night 与夜晚对策解锁点距离过远：nearest={near}")

        if "tutorial_cold" in feats:
            near = find_nearest_unlock(lvl, ["frostshell"])
            if near and near[0] > 6:
                warns.append(f"[Level {lvl}] tutorial_cold 与寒冷对策解锁点距离过远：nearest={near}")

        if "tutorial_restriction" in feats:
            near = find_nearest_unlock(lvl, ["splitter"])
            if near and near[0] > 8:
                warns.append(f"[Level {lvl}] tutorial_restriction 与同类惩罚对策解锁点距离过远：nearest={near}")

    # 这是报告：默认不进 errs（不 fail），只打印 warn
    if warns:
        print("WARN:")
        for w in warns[:20]:
            print(" -", w)
        if len(warns) > 20:
            print(f" - ... and {len(warns)-20} more")

    return []


def main():
    levels = json.loads(LEVELS_PATH.read_text(encoding="utf-8"))
    assert isinstance(levels, list), "levels_generated.json 应为数组"

    errs = []
    prev_target = None
    empty_unlock = 0

    for i, lv in enumerate(levels):
        idx = lv.get("id", i+1)
        name = lv.get("name", "")

        # 1) 出战位上限
        if lv.get("max_field_ducks", 999) > 10:
            errs.append(f"[id={idx} {name}] max_field_ducks > 10")

        # 2) night_ratio 合法性
        if not lv.get("night_cycle", False) and lv.get("night_ratio", 0) != 0:
            errs.append(f"[id={idx} {name}] night_cycle=false 但 night_ratio != 0")

        # 3) money_target 非递减（至少对 1..N 不要回落）
        target = lv.get("money_target", None)
        if isinstance(target, (int, float)):
            if prev_target is not None and target + 1e-6 < prev_target:
                errs.append(f"[id={idx} {name}] money_target 回落: {prev_target:.2f} -> {target:.2f}")
            prev_target = target

        # 4) 教学关解锁/特性为空统计
        if idx <= 30:
            if not lv.get("unlock_ducks") and not lv.get("features") and not lv.get("events"):
                empty_unlock += 1

    # 🟢 [解锁曲线] 从单一真理源加载
    expected_curve, expected_total, expected_max_level = load_expected_unlock_curve()

    # Unlock curve regression
    errs.extend(validate_unlock_curve(levels, expected_curve, expected_total, expected_max_level))

    # Duck asset cross check
    errs.extend(validate_unlocked_ducks_exist(levels))

    # Duck sprite existence check
    errs.extend(validate_duck_sprites_exist())

    # Unlock cadence check
    errs.extend(validate_unlock_cadence(expected_curve))

    # Tutorial coverage report (warnings only, doesn't fail)
    report_tutorial_coverage(levels, expected_curve)

    print("=== VALIDATION RESULT ===")
    print(f"levels: {len(levels)}")
    print(f"teaching(<=30) empty unlock/features/events: {empty_unlock}/30")
    if errs:
        print("ERRORS:")
        for e in errs[:50]:
            print(" -", e)
        if len(errs) > 50:
            print(f"... and {len(errs)-50} more")
        raise SystemExit(1)
    else:
        print("OK")

if __name__ == "__main__":
    main()
