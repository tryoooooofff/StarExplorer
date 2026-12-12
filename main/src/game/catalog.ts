import type { Engine, Planet, Profile } from './wire';

export const slotNames = [
  '基础框架',
  '主引擎',
  '生态循环',
  '驾驶室',
  '外壳装甲',
  '休眠仓',
  '仓库',
  '舰载计算机',
  '副引擎',
];
export const slotHints = [
  '决定结构强度、舱位数量和副引擎挂点。',
  '控制巡航速度与加速度。可在研发中心制造专属引擎。',
  '维持舱内供氧，提升精力恢复效率。',
  '优化操纵响应，提升飞船加速度。',
  '抵抗冲击，并提高耐热和耐压上限。',
  '在飞行中按 C 进入休眠，快速恢复精力。过久会损失生命。',
  '扩展矿石储存能力，提高采矿区产量。',
  '优化姿态与重力补偿，提升反重力强度。',
  '需要双挂点框架。副引擎叠加 46% 的推力与完整特性。',
];
const drives = ['未安装', '脉冲引擎 I', '离子引擎 II'];
export const options = [
  ['', '三角型基础框架', '隼型扩展框架', '星翼重型框架'],
  drives,
  ['', '简易生态循环', '闭环供氧系统', '生物再生系统'],
  ['', '基础驾驶室', '增强驾驶室', '神经连接舱'],
  ['', '轻型铝合金', '强化钛合金', '碳晶复合装甲'],
  ['未安装', '标准休眠仓', '深度休眠仓'],
  ['未安装', '折叠货舱', '扩容货舱'],
  ['未安装', '导航计算机', '量子计算机'],
  drives,
];
export const specs = [
  ['', '1 个内舱 · 单引擎 · 360 SP', '2 个内舱 · 双引擎 · 520 SP', '3 个内舱 · 双引擎 · 680 SP'],
  ['', '12 — 1,280 m/s · 86 m/s²', '9 — 1,540 m/s · 108 m/s²'],
  ['', '精力恢复 0.65/s', '精力恢复 1.30/s', '精力恢复 1.95/s'],
  ['', '标准加速度', '加速度 +12 m/s²', '加速度 +24 m/s²'],
  ['', '1,280 K · 3.6 MPa', '1,920 K · 6.0 MPa · +220 SP', '2,560 K · 8.4 MPa · +440 SP'],
  ['', '恢复 8/s · 安全时长 20s', '恢复 10/s · 安全时长 40s'],
  ['', '每个采矿区 +1 矿石/周期', '每个采矿区 +2 矿石/周期'],
  ['', '反重力 +0.25 G', '反重力 +0.50 G'],
];
specs.push(specs[1]);
export const abilities = ['超频脉冲', '重力抵消', '量子勘探', '循环增益', '惯性缓冲', '热流隔绝'];
export const perks = [
  '超推速度上限增至 165%',
  '反重力强度 +0.9 G',
  '探测耗时减半',
  '精力恢复 +0.8/s',
  '超推过载伤害 -65%',
  '免除再入热损伤',
];
export const engineName = (e: Engine) =>
  `跃迁引擎 ${e.serial.toString(16).padStart(8, '0').slice(-4).toUpperCase()}`;
export function part(p: Profile, s: number, v: number = p.gear[s]) {
  const engine = (s === 1 || s === 8) && v >= 3 ? p.engines[v - 3] : undefined;
  const t = s >= 5 ? v : v - 1,
    price = [2400, 1800, 1100, 1300, 1500, 900, 780, 1150, 950][s];
  const free = v === 0 || engine || !!(p.owned[s] & (1 << v));
  return {
    engine,
    name: engine ? engineName(engine) : options[s][v],
    spec: engine ? `${engine.low} — ${fmt(engine.top)} m/s · ${engine.accel} m/s²` : specs[s][v],
    credits: free ? 0 : price * t,
    ore: free ? 0 : (Math.floor(price / 50) + 8) * t,
  };
}
export const materials = [
  ['航空铝', 'Al', '轻质金属，易加工，适合初期的推进器结构。'],
  ['钛铌合金', 'Ti', '兼具抗冲击性与热稳定性的工程合金。'],
  ['碳晶纤维', 'C', '具有优秀的比强度，减轻发动机负担。'],
  ['超导陶瓷', 'Sc', '在极高温度下依然能够传输能量。'],
  ['中子凝晶', 'Ne', '压缩的简并材料，具有极高的体积强度。'],
  ['虚空合金', 'Vx', '通过真空能量耦合形成的超轻复合材料。'],
];
// Preview only. Rust repeats this calculation before the engine is created.
export function materialProperties(id: number, q: number) {
  const [d, s, t] = [
    [27, 310, 920],
    [45, 870, 1630],
    [18, 1200, 2540],
    [38, 1020, 3100],
    [126, 2250, 4840],
    [12, 1800, 6680],
  ][id];
  const strength = s + 120 * q,
    heat = t + 160 * q;
  return {
    density: d / 10,
    strength,
    heat,
    power: Math.floor(strength / 18) + Math.floor(heat / 62) + Math.floor(500 / d) + 70 * q,
  };
}
export const disciplines = ['推进力学', '时空物理', '量子科学', '能量工程'];
export const theories = [
  '牛顿运动定律',
  '轨道力学',
  '等离子推进',
  '磁约束喷流',
  '相对论推进',
  '光帆跃迁',
  '万有引力',
  '狭义相对论',
  '广义相对论',
  '引力透镜',
  '时空曲率',
  '虫洞稳定性',
  '波粒二象性',
  '测不准原理',
  '量子隧穿',
  '量子纠缠',
  '量子场论',
  '真空涨落',
  '热力学定律',
  '电磁感应',
  '超导传输',
  '可控核聚变',
  '正反物质湮灭',
  '零点能提取',
];
export const theoryText = [
  '分析物体受力、质量和运动的关系。',
  '计算中心引力场中航天器的轨迹。',
  '用带电粒子定向运动产生持续推力。',
  '磁场整形使喷流速度更加均匀。',
  '对接近光速运动的惯性进行建模。',
  '用高能光子压力驱动轻质帆面。',
  '理解质量产生的相互吸引。',
  '建立不同惯性参考系之间的坐标变换。',
  '用几何模型描述引力与加速度。',
  '从远方光线的偏折推断引力场。',
  '通过局域曲率分布模拟空间位移。',
  '寻找可长期维持的假想时空通道。',
  '观察微粒表现出的干涉与碰撞特征。',
  '描述微观位置与动量的不确定性。',
  '研究微观粒子穿过势垒的现象。',
  '研究远距离粒子间的非经典关联。',
  '把基本粒子视为量子场的激发。',
  '分析最低能量状态的短时变化。',
  '建立能量守恒和熵的基础模型。',
  '利用变化的磁场在导体内激发电流。',
  '减少引擎线圈中的传输损耗。',
  '通过聚变获得持续的恒星级能源。',
  '研究质量向辐射能量的转化。',
  '研究量子基态的假想能量收集方式。',
];
export function researchCost(p: Profile, kind: number, id: number, time: number) {
  const q = p.mats[id] || 0,
    n = id % 6;
  const [credits, ore, d] =
    kind === 1
      ? [400 + q * 250 + id * 100, 8 + q * 6 + id * 2, 5 + 2 * q]
      : kind === 2
        ? [350 + n * 280, 6 + n * 4, 4 + n * 2]
        : [800 + time * 20, 18 + Math.floor(time / 2), time];
  return {
    credits,
    ore,
    duration: Math.ceil((d * (10 - Math.min(5, p.sites.filter((s) => s.kind === 1).length))) / 10),
  };
}
export const structures = [
  { name: '工厂', credits: 700, ore: 16, color: '#ffb344', effect: '星币 +90 / 10s' },
  { name: '实验室', credits: 1100, ore: 24, color: '#7fc2ff', effect: '研发耗时 −10% · 上限 50%' },
  { name: '采矿区', credits: 540, ore: 10, color: '#55dfcb', effect: '晶矿 +4 / 10s' },
];
export const galaxies = ['银河系', '仙女座星系', '三角座星系', '大麦哲伦星系'];
export const systems = [
  '太阳系',
  '天苑四',
  '南门二',
  '天狼星',
  '阿尔法',
  '米拉',
  '曙光',
  '参宿',
  '阿特拉斯',
  '望舒',
  '英仙',
  '织女星',
  '黄昏',
  '长庚',
  '新月',
  '逐日',
];
export function planetName(id: number) {
  return id < 6
    ? ['水星', '金星', '地球', '火星', '木星', '土星'][id]
    : systems[Math.floor(id / 6)] + ' ' + ['I', 'II', 'III', 'IV', 'V', 'VI'][id % 6];
}
export const weather = ['晴朗', '微风', '多云', '强风暴', '电离风暴', '极端寒潮'];
export const air = ['稀薄真空', '氮氧大气', '二氧化碳', '甲烷', '硫化气体', '氢氦大气'];
export const scanned = (p: Profile, i = p.dest) => !!(p.scans[Math.floor(i / 8)] & (1 << i % 8));
export const safe = (v?: Planet) =>
  !!v && v.air === 1 && v.weather < 3 && v.temp >= -40 && v.temp <= 63 && v.gravity < 1.6;
export const colorOf = (id: number, v?: Planet) =>
  id < 6
    ? ['#c7afa4', '#e59347', '#56affa', '#d8744c', '#e7c28a', '#d8ad7c'][id]
    : safe(v)
      ? '#68c2b5'
      : ['#b5a188', '#f8b481', '#cb8e6a', '#8ca4ee', '#a79ad1', '#77cbe7'][(id * 7 + Math.floor(id / 6)) % 6];
export const fmt = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
export const events = [
  '',
  '模块已安装',
  '星币或晶矿不足',
  '框架容量不足，请先升级或卸下其他舱室',
  '研发已开始',
  '已有研发任务进行中',
  '尚未满足研发条件',
  '研究完成，资料库已更新',
  '新引擎已入库，可在飞船改装中装配',
  '导航目标已更新',
  '探测球已发射',
  '环境适宜，已开放降落',
  '环境过于恶劣，无法安全降落',
  '建设完成，设施已投产',
  '该位置无法建造',
  '已安全着陆，地表建设已开启',
  '请先将星球对准视野中心',
  '请先发射探测球确认地表环境',
  '降落辅助已开启，可随时制动接管',
  '已切换至手动驾驶',
  '请先安装休眠仓',
  '已返回近地轨道',
  '该引擎已用于另一挂点',
  '引擎库存已满',
  '生命维持失效，紧急救援已完成',
  '驾驶员呼号已更新',
  '模块已卸下',
];
