"""演化树 —— 按人体姿态分层, 只用 棱-棱 / 顶-顶 两种连接。

横轴 = 连接方式:
   E 支 (棱-棱)  「铰接」: 共用一条棱, 像书页一样张开; 单元数 = 叶片数
   V 支 (顶-顶)  「放射」: 共用一点, 朝不同方向伸出; 单元数 = 方向数

纵轴 = 人需要的包裹程度, 由该形态实际能容纳的身体姿态决定:
   S0 穿过 · S1 倚靠 · S2 坐憩 · S3 环坐 · S4 仰卧
"""
import json

STATIONS = [
    {"id": "S0", "name": "穿过", "pose": "duck", "hint": "净高 1.0–1.2 m", "y": 0.06},
    {"id": "S1", "name": "倚靠", "pose": "lean", "hint": "齐腰 0.85–1.0 m", "y": 0.29},
    {"id": "S2", "name": "坐憩", "pose": "sit",  "hint": "座高 0.42–0.46 m", "y": 0.52},
    {"id": "S3", "name": "环坐", "pose": "sit",  "hint": "三面以上围合", "y": 0.75},
    {"id": "S4", "name": "蜷卧", "pose": "lie",  "hint": "可侧躺或蜷卧", "y": 0.97},
]

LINEAGE = {
    "edge": {"name": "棱-棱 铰接支", "sub": "共用一条棱",
             "logic": "绕一条棱张开。叶片数决定围合多少, 上限 5 片 (6 片必然穿插)。"
                      "这一支最 '活': 开合角度可随人数变。",
             "limit": "≤ 5 片 / 条棱"},
    "vertex": {"name": "顶-顶 放射支", "sub": "共用一个顶点",
               "logic": "从一个点朝不同方向伸出。方向数决定包裹得多密, "
                        "下限夹角约 50°, 所以 9–10 个方向就到顶。",
               "limit": "≤ 8–10 方向 / 个顶点"},
}

# station / parent / tier
TREE = {
    "E2": {"station": "S2", "parent": None, "tier": "short"},
    "E3": {"station": "S3", "parent": "E2", "tier": "final"},
    "E4": {"station": "S3", "parent": "E3", "tier": "short"},
    "E5": {"station": "S4", "parent": "E4", "tier": "final"},
    "E6": {"station": "S4", "parent": "E5", "tier": "invalid"},

    "V2": {"station": "S0", "parent": None, "tier": "final"},
    "V3": {"station": "S1", "parent": "V2", "tier": "short"},
    "V4": {"station": "S3", "parent": "V3", "tier": "final"},
    "V6": {"station": "S3", "parent": "V4", "tier": "short"},
    "V8": {"station": "S3", "parent": "V6", "tier": "out"},
}

SELECTED = [
    {"id": "V2", "role": "穿越节点",
     "why": "唯一在悬索下形成 '门洞' 的形态 —— 人低头穿过而不是停下"},
    {"id": "E3", "role": "动态坐憩",
     "why": "三叶 120° 张开, 开合角随人数变, 一个单元组服务 1–3 人, 顶部通透"},
    {"id": "V4", "role": "标准坐靠",
     "why": "109.5° 均匀四向, 每面都能靠; 悬挂只需 1 个吊点"},
    {"id": "E5", "role": "侧风屏蔽",
     "why": "五叶围合近 300°, 棱-棱连接的极限; 唯一能挡侧风的形态"},
    {"id": "E4", "role": "多人环坐",
     "why": "四叶 90° 环绕, 顶部开口, 对应集市时的小型停留圈"},
]


def build():
    forms = {f["id"]: f for f in json.load(open("forms.json"))}
    nodes = []
    for fid, meta in TREE.items():
        f = forms[fid]
        nodes.append({
            "id": fid, "name": f["name"], "cls": f["cls"], "n": f["n"],
            "size": f["size"], "note": f["note"], "posture": f["posture"],
            "inter": f["inter"], "station": meta["station"],
            "parent": meta["parent"], "tier": meta["tier"],
            "final": meta["tier"] == "final",
        })
    edges = [{"from": m["parent"], "to": fid}
             for fid, m in TREE.items() if m["parent"]]
    return {"stations": STATIONS, "nodes": nodes, "edges": edges,
            "lineage": LINEAGE, "selected": SELECTED}


if __name__ == "__main__":
    t = build()
    json.dump(t, open("tree.json", "w"), ensure_ascii=False, indent=1)
    print(f"stations {len(t['stations'])} nodes {len(t['nodes'])} edges {len(t['edges'])}")
    for s in t["stations"]:
        print(f"  {s['id']} {s['name']}: {[n['id'] for n in t['nodes'] if n['station']==s['id']]}")
    print("final:", [n["id"] for n in t["nodes"] if n["final"]])
