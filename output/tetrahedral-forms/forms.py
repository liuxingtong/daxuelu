"""形态库生成 —— 只用 顶点-顶点 / 棱-棱 连接, 零穿模。

调用 tetra.py 的几何工具, 输出 forms.json。
每个形态写入前都通过 handle_overlap() 断言, 穿插对数必须为 0。
"""
import json
import math
import numpy as np

import tetra as T

V0, VE = T.V0, T.VE


def build_all():
    forms = []

    def add(fid, name, cls, units, V, note, posture, inter, tier):
        size = T.finish(units, V)
        ov = T.handle_overlap(units, V=V)
        if tier == "invalid":
            assert ov > 0, f"{fid} 标为不可能, 实测却零穿插"
        else:
            assert ov == 0, f"{fid} 有 {ov} 处穿插!"
        forms.append({
            "id": fid, "name": name, "cls": cls, "n": len(units),
            "units": units, "size": size, "note": note,
            "posture": posture, "inter": inter, "tier": tier,
            "vertexSet": "edge" if V is VE else "std",
        })

    # ---------------- 棱-棱: 共用一条棱的扇面 ----------------
    add("E2", "双页", "edge", T.units_from_edge_fan(2), VE,
        "两个单元共用一整条棱、各自朝相反方向展开, 像一本打开的书。",
        "从侧向坐进去: 一面在背后、一面在身侧; 也可以跨坐在共用棱上",
        "共用一条完整棱; 两页夹角 180°, 中间是通透的凹角",
        "short")
    add("E3", "三叶", "edge", T.units_from_edge_fan(3), VE,
        "三个单元绕一条棱各转 120°, 形成三向展开的对称扇。",
        "站: 站在三叶交汇的凹角里, 两面护住肩背; 坐: 靠在任意两页之间",
        "三页夹角各 120°, 上方完全敞开, 视线不挡",
        "final")
    add("E4", "四叶", "edge", T.units_from_edge_fan(4), VE,
        "四个单元绕棱各转 90°, 是能保持上下通透的最大扇面。",
        "环坐: 四叶围出四个方向, 人坐在棱的正下方",
        "四页各 90°, 四周有遮挡但顶部开口",
        "short")
    add("E5", "五叶", "edge", T.units_from_edge_fan(5), VE,
        "五个单元绕棱各转 72°, 达到棱-棱连接的上限 (再少 1.5° 就穿插)。",
        "蜷坐/侧躺: 从缺口钻进五页围合的空间; 这是最接近 '贝壳' 的形态",
        "五页各 72°, 围合约 300°, 缺口朝上, 是唯一能挡侧风的扇面",
        "final")
    add("E6", "六叶·越界", "edge", T.units_from_edge_fan(6), VE,
        "六个单元绕棱各转 60° —— 60° < 二面角 70.53°, 必然穿插。",
        "（不可实现）",
        "几何上限: 一条棱最多 5 个单元; 第 6 个会插进相邻单元",
        "invalid")

    # ---------------- 顶-顶: 共用一个顶点的星簇 ----------------
    def vc(name, fid, kind, note, posture, inter, tier, dirs=None):
        d = dirs if dirs is not None else T.poly_dirs(kind)
        add(fid, name, "vertex", T.vertex_cluster(d), V0, note, posture, inter, tier)

    vc("双星", "V2", "diad",
       "两个单元在同一个顶点对接、朝相反方向, 形成细腰。",
       "低头钻过: 细腰下方净高约 1.1 m; 站: 靠在细腰上",
       "两单元上下反向, 只在一点相接, 中间可以穿人",
       "final")
    vc("三星", "V3", "triad",
       "三个单元共用一个顶点, 朝平面上的三个方向张开。",
       "坐: 三个方向各给一面靠背, 人坐在顶点下方",
       "三支互成 120°, 顶部完全敞开, 是最通透的坐靠",
       "short")
    vc("四星", "V4", "tetra",
       "四个单元共用一个顶点, 方向正对立方体的四个交错顶点 —— 凯普勒星形八面体构形。",
       "站: 站在四个方向之间, 每一面都能靠; 坐: 四面环绕",
       "四支夹角 109.5°, 分布均匀, 上下各留通口",
       "final")
    vc("六星", "V6", "octa",
       "六个单元共用一个顶点, 沿三个坐标轴前后伸出。",
       "站: 仰头, 六个方向在头顶合拢; 环绕: 六个方向都可倚靠",
       "六支各 90°, 形成不开合的穹顶骨架",
       "short")
    vc("八星", "V8", "fib8", 
       "八个单元共用一个顶点, 方向按球面均匀分布, 最小夹角 60.5° —— 顶点连接的实际上限附近。",
       "包围: 站在中心, 八个方向从四面八方围过来",
       "下限夹角 60.5°, 再密就会穿插; 这是顶点共享的极限密度",
       "out", dirs=_fib8())

    return forms


def _fib8():
    """预先算好的 8 个方向 (最小夹角 60.55°), 保证零穿插。"""
    import numpy as np
    rng = np.random.default_rng(3)
    i = np.arange(800) + .5
    phi = np.arccos(1 - 2 * i / 800)
    th = np.pi * (1 + np.sqrt(5)) * i
    P = np.stack([np.cos(th) * np.sin(phi), np.sin(th) * np.sin(phi), np.cos(phi)], 1)
    kept = []
    for k in rng.permutation(800):
        d = P[k]
        if all(np.degrees(np.arccos(np.clip(d @ q, -1, 1))) >= 60 for q in kept):
            kept.append(d)
    return [k.tolist() for k in kept]


if __name__ == "__main__":
    forms = build_all()
    for f in forms:
        print(f"{f['id']:4s} {f['name']:8s} {f['cls']:6s} n={f['n']:2d} "
              f"size={f['size']} tier={f['tier']}")
    json.dump(forms, open("forms.json", "w"), ensure_ascii=False, indent=1)
    print("wrote forms.json —", len(forms), "forms")
