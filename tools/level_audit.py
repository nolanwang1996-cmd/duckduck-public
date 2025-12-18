import json, statistics

levels = json.load(open("levels_generated.json","r",encoding="utf-8"))

def stat(key):
    arr=[l[key] for l in levels if key in l]
    return min(arr), statistics.median(arr), max(arr)

for k in ["duration_s","money_start","money_target","duckweed_growth","overflow_fine","market_volatility","max_field_ducks"]:
    mn,md,mx = stat(k)
    print(f"{k:18} min={mn:.2f}  p50={md:.2f}  max={mx:.2f}")

# 简单判断：如果起手钱>100 且你游戏里静态关卡起手钱通常<50，那就很像“分单位”
mn,md,mx = stat("money_start")
if md > 100:
    print("\n[警告] money_start 中位数 > 100，很可能单位是“分”，建议整体 /100 变成“元”。")
