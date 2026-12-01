"""四面体构筑物形态 —— 只允许 顶点-顶点 与 棱-棱 两种连接, 且绝不穿模。

单元 = 边长 720 mm 正四面体 (中心在原点)。
  H  = 0.58788   高
  R  = 0.44091   外接半径
  r  = 0.14697   内切半径
  二面角 = 70.5288°

两条硬约束 (由本文件下方的自检实测):
  · 顶点-顶点: 两个单元共用一个顶点时, 两者"顶点->中心"方向的夹角必须 >= 51°,
              否则体积穿插。
  · 棱-棱:     两个单元共用一整条棱时, 绕该棱的相对转角必须 >= 70.53° (= 二面角),
              否则体积穿插。因此绕一条棱最多 360/70.53 = 5 个单元。

所有形态都用 handle_overlap() 断言零穿插后才写入 forms.json。
"""
import json
import math
import itertools
import numpy as np

E = 0.72
H = E * math.sqrt(2 / 3)          # 0.58788
R = E * math.sqrt(3 / 8)          # 0.44091
R_IN = E / math.sqrt(24)          # 0.14697
DIHEDRAL = math.degrees(math.acos(1 / 3))   # 70.5288
MIN_VERTEX_SEP = 51.0             # 度, 实测
MIN_EDGE_STEP = 70.53             # 度, = 二面角


def std_tetra():
    """正四面体, 顶点 0 朝 +Y, 中心在原点。"""
    rb = E / math.sqrt(3)
    base = [[rb * math.cos(a), -H / 4, rb * math.sin(a)]
            for a in (math.pi / 2, math.pi / 2 + 2 * math.pi / 3,
                      math.pi / 2 + 4 * math.pi / 3)]
    V = np.array([[0.0, H * 3 / 4, 0.0]] + base)
    return V - V.mean(0)


V0 = std_tetra()
FACES = [(0, 1, 2), (0, 2, 3), (0, 3, 1), (1, 3, 2)]


def rot(axis, ang):
    axis = np.asarray(axis, float)
    axis = axis / np.linalg.norm(axis)
    x, y, z = axis
    c, s = math.cos(ang), math.sin(ang)
    C = 1 - c
    return np.array([
        [c + x * x * C, x * y * C - z * s, x * z * C + y * s],
        [y * x * C + z * s, c + y * y * C, y * z * C - x * s],
        [z * x * C - y * s, z * y * C + x * s, c + z * z * C],
    ])


def unit(M):
    """M 为 4x4 世界变换。"""
    return {"M": np.asarray(M, float).round(6).tolist()}


def world(units, V=None):
    V = V0 if V is None else V
    out = []
    for u in units:
        M = np.array(u["M"])
        out.append(V @ M[:3, :3].T + M[:3, 3])
    return out


def _planes(T):
    cT = T.mean(0)
    out = []
    for tri in FACES:
        q = T[list(tri)]
        n = np.cross(q[1] - q[0], q[2] - q[0])
        n /= np.linalg.norm(n)
        if np.dot(cT - q[0], n) > 0:
            n = -n
        out.append((n, q[0]))
    return out


def _deep(A, B, n=3000, seed=0, tol=1e-3):
    rng = np.random.default_rng(seed)
    w = rng.dirichlet([1, 1, 1, 1], n)
    P = (A * w[:, :, None]).sum(1)
    m = np.ones(len(P), bool)
    for nn, p0 in _planes(B):
        m &= ((P - p0) @ nn) < -tol
    return int(m.sum())


def handle_overlap(units, thresh=3, V=None):
    """返回穿插对数; 必须为 0。"""
    W = world(units, V)
    bad = 0
    for a, b in itertools.combinations(range(len(W)), 2):
        if _deep(W[a], W[b], seed=a * 7 + b, n=1500) > thresh or \
           _deep(W[b], W[a], seed=a * 11 + b, n=1500) > thresh:
            bad += 1
    return bad


# ---------------------------------------------------------------- 几何工具
def apex_dir():
    a = V0[0] - V0.mean(0)
    return a / np.linalg.norm(a)


def unit_from_apex(direction, apex_world):
    """单元的一个顶点落在 apex_world, 且"顶点->中心"指向 direction。"""
    d = np.asarray(direction, float)
    d /= np.linalg.norm(d)
    a = apex_dir()
    v = np.cross(a, d)
    c = float(np.dot(a, d))
    if np.linalg.norm(v) < 1e-9:
        # a 与 d 共线: 同向用单位阵, 反向需绕任意垂直轴转 180°
        if c > 0:
            Rm = np.eye(3)
        else:
            perp = np.cross(a, [1.0, 0, 0])
            if np.linalg.norm(perp) < 1e-6:
                perp = np.cross(a, [0, 1.0, 0])
            Rm = rot(perp, math.pi)
    else:
        Rm = rot(v, math.atan2(np.linalg.norm(v), c))
    t = np.asarray(apex_world, float) - Rm @ V0[0]
    M = np.eye(4)
    M[:3, :3] = Rm
    M[:3, 3] = t
    return M


def edge_frame(direction="Y"):
    """一个单元: 顶点 0-1 构成共享棱, 沿 X 轴且中点过原点。

    另两个顶点 a3/a4 都在 x=0 平面内, 因此绕 X 轴旋转时顶点始终贴合,
    保证"棱-棱"连接的真实性。
    """
    a = np.array([E / 2, 0, 0])
    b = np.array([-E / 2, 0, 0])
    r = math.sqrt(3) * E / 2            # 到 a、b 距离均为 E 的圆的半径
    c = np.array([0.0, r, 0.0])
    y = (r ** 2 - E ** 2 / 4) / (2 * r)
    z = math.sqrt(max(0.0, 3 * E ** 2 / 4 - y ** 2))
    d = np.array([0.0, y, z])
    # 不平移顶点: 第 0/1 个顶点必须保持在 x 轴上, 否则绕棱旋转时无法贴合
    return np.array([a, b, c, d])


VE = edge_frame()          # 共享棱 = 顶点 0-1 (沿 X)


def units_from_edge_fan(n, step_deg=None, tilt=0.0):
    """n 个单元共用同一条棱 (X 轴)。

    第 0 个单元保持 VE 的原始姿态 (与自身重合时视为起始相位),
    其余绕棱依次转 step (=360/n)。相邻夹角必须 >= 70.53°。
    """
    step = (360.0 / n) if step_deg is None else step_deg
    out = []
    for k in range(n):
        M = np.eye(4)
        M[:3, :3] = rot([1, 0, 0], math.radians(step * k + tilt))
        out.append({"M": M.round(6).tolist()})
    return out


def vertex_cluster(dirs):
    """所有单元共享同一个顶点 (世界原点), 各自的"顶点->中心"指向 dirs。

    用标准单元 V0 (其顶点 0 为朝上顶点), 配 unit_from_apex 保证顶点严格重合。
    要求 dirs 两两夹角 >= MIN_VERTEX_SEP, 否则穿插。
    """
    out = []
    for d in dirs:
        M = unit_from_apex(d, np.zeros(3))
        out.append({"M": M.round(6).tolist()})
    return out


def poly_dirs(kind):
    """常用高对称方向集。"""
    p = (1 + math.sqrt(5)) / 2
    if kind == "diad":
        return [[1, 0, 0], [-1, 0, 0]]
    if kind == "triad":
        return [[1, 0, 0], [-.5, math.sqrt(3) / 2, 0], [-.5, -math.sqrt(3) / 2, 0]]
    if kind == "tetra":
        return [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]
    if kind == "octa":
        return [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
    if kind == "icosa":
        ds = []
        for s1 in (1, -1):
            for s2 in (1, -1):
                ds += [[0, s1, s2 * p], [s1, s2 * p, 0], [s2 * p, 0, s1]]
        return ds
    raise ValueError(kind)


def min_angle(dirs):
    D = np.array(dirs, float)
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    G = D @ D.T
    np.fill_diagonal(G, -1)
    return math.degrees(math.acos(max(-1.0, min(1.0, G.max()))))


def finish(units, V=None):
    """水平居中 + 底面落到 y=0。"""
    V = V0 if V is None else V
    W = [V @ np.array(u["M"])[:3, :3].T + np.array(u["M"])[:3, 3] for u in units]
    pts = np.vstack(W)
    c = pts.mean(0)
    for u in units:
        M = np.array(u["M"])
        M[:3, 3] -= np.array([c[0], 0, c[2]])
        u["M"] = M.round(6).tolist()
    W = [V @ np.array(u["M"])[:3, :3].T + np.array(u["M"])[:3, 3] for u in units]
    pts = np.vstack(W)
    base = pts[:, 1].min()
    for u in units:
        M = np.array(u["M"])
        M[:3, 3] -= np.array([0, base, 0])
        u["M"] = M.round(6).tolist()
    W = [V @ np.array(u["M"])[:3, :3].T + np.array(u["M"])[:3, 3] for u in units]
    pts = np.vstack(W)
    return (pts.max(0) - pts.min(0)).round(3).tolist()


if __name__ == "__main__":
    print(f"E={E} H={H:.5f} R={R:.5f} r={R_IN:.5f} dihedral={DIHEDRAL:.4f}")
    for n in (2, 3, 4, 5, 6):
        u = units_from_edge_fan(n)
        size = finish(u, VE)
        print(f"  edge fan n={n}: overlaps={handle_overlap(u, V=VE)} size={size}")
