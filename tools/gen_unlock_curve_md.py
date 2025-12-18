#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
自动生成 docs/duck_unlock_curve.md 从 docs/unlock_curve.json
确保文档与单一真理源保持一致
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "docs" / "unlock_curve.json"
OUT = ROOT / "docs" / "duck_unlock_curve.md"


def main():
    data = json.loads(SRC.read_text(encoding="utf-8"))
    pts = {int(k): v for k, v in data["points"].items()}
    
    lines = []
    lines.append("# Duck Unlock Curve (Levels 1–120)\n\n")
    lines.append("> 单一真理源：`docs/unlock_curve.json`\n")
    lines.append("> 此文档由 `tools/gen_unlock_curve_md.py` 自动生成，请勿手动编辑\n\n")
    lines.append("## 解锁曲线表\n\n")
    lines.append("| Level | Unlock Duck IDs |\n")
    lines.append("|---:|---|\n")
    
    for lvl in sorted(pts.keys()):
        lines.append(f"| {lvl} | {', '.join(pts[lvl])} |\n")
    
    lines.append("\n## 规则\n")
    lines.append("- 只有对应关卡写 unlock_ducks；其他关卡写 [] 或不写。\n")
    lines.append(f"- {data.get('range', [0, 0])[1]} 关后不再新增解锁（已完成 {data.get('total_unlocks', 0)} 只）。\n")
    
    OUT.write_text("".join(lines), encoding="utf-8")
    print(f"[OK] wrote {OUT}")


if __name__ == "__main__":
    main()

