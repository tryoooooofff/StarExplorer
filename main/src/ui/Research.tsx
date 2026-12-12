import { useEffect, useRef, useState } from 'react';
import {
  Atom,
  Boxes,
  Check,
  ChevronRight,
  Clock3,
  Cpu,
  Fan,
  Layers,
  LockKeyhole,
  Package,
  Zap,
} from 'lucide-react';
import {
  abilities,
  disciplines,
  fmt,
  materialProperties,
  materials,
  part,
  perks,
  researchCost,
  theories,
  theoryText,
} from '@/game/catalog';
import { Act } from '@/game/wire';
import { ActionButton, type GameProps, Money, SectionTitle } from './atoms';

const sections = [
  ['材料研发', Layers],
  ['理论研究', Atom],
  ['引擎研发', Fan],
  ['引擎库', Package],
] as const;
function Blueprint() {
  return (
    <svg
      viewBox="0 0 520 203"
      className="engine-plan"
      aria-label="引擎结构图"
      role="img"
      fill="none"
      stroke="#9bdffb"
      strokeWidth="1.3"
    >
      <defs>
        <linearGradient id="metal" x2="0" y2="1">
          <stop stopColor="#305671" />
          <stop offset=".42" stopColor="#142f47" />
          <stop offset=".92" stopColor="#081b2d" />
          <stop offset="1" stopColor="#315773" />
        </linearGradient>
      </defs>
      <g opacity=".5" strokeDasharray="7 4" strokeWidth=".65">
        <path d="M26 101h468M82 24v160M413 24v160M30 38h464M30 164h464" />
      </g>
      <g transform="rotate(-8 250 104)">
        <g fill="url(#metal)">
          <path d="m70 66 63 9v52l-63 10c13-18 13-53 0-71Z" />
          <ellipse cx="70" cy="101" rx="13" ry="35.5" />
          <path d="M127 61h102v81H127c-11-13-12-63 0-81Z" />
          {Array.from({ length: 13 }, (_, i) => (
            <ellipse
              key={i}
              cx={132 + i * 7}
              cy="101.5"
              rx="10"
              ry={44 + i * 0.35}
              fill={i % 4 === 0 ? '#58b5ca' : 'url(#metal)'}
            />
          ))}
          <path d="M200 48h96v107h-96c17-21 18-83 0-107Z" />
          <path d="M231 43h18v117h-18c14-18 18-95 0-117ZM268 43h18v117h-18c16-23 15-96 0-117Z" />
          <path d="M185 56h124l23 25H178zM178 124h150l-19 22H185z" />
          <path d="M278 64h62v75h-62c28-11 27-64 0-75Z" />
          {Array.from({ length: 6 }, (_, i) => (
            <ellipse key={i} cx={300 + i * 9} cy="101.5" rx="18" ry="46" />
          ))}
          <path d="M345 62c22 10 22 68 0 79l73 24V38Z" />
          <ellipse cx="418" cy="101.5" rx="33" ry="63.5" />
        </g>
        <path d="M356 76l43-22M361 86l31-12M363 96l23-4M363 106l23 6M360 116l31 13M354 125l44 25" />
        <ellipse cx="419" cy="102" rx="27" ry="55" fill="#071421" strokeWidth="3" />
        <ellipse cx="419" cy="102" rx="21" ry="47" stroke="#ffb629" strokeWidth="3" />
        <ellipse cx="418" cy="102" rx="11" ry="28" stroke="#ffbd35" />
        <path d="M148 92h112v19H148z" fill="#183951" />
        <path d="M155 101h94" stroke="#ffb82c" strokeWidth="5" strokeDasharray="9 4" />
        <path d="M191 63h73M191 137h73M237 68h32l8 7M226 130h48l6-4" />
      </g>
      <g stroke="#ffbd37" strokeWidth="1">
        <path d="M166 81 132 34H65M336 127l24 45h82" />
        <circle cx="166" cy="81" r="3" />
        <circle cx="336" cy="127" r="3" />
      </g>
    </svg>
  );
}
function Queue({ g }: GameProps) {
  const job = g.profile.job;
  const [, refresh] = useState(0);
  useEffect(() => {
    if (job.kind) {
      const i = setInterval(() => refresh((n) => n + 1), 250);
      return () => clearInterval(i);
    }
  }, [job.kind]);
  if (!job.kind)
    return (
      <span className="queue empty">
        <i />
        实验室空闲
      </span>
    );
  const seconds = Math.max(0, job.end - g.time);
  return (
    <div className="queue">
      <Clock3 size={15} />
      <span>
        {job.kind === 1 ? materials[job.a][0] : job.kind === 2 ? theories[job.a] : '引擎实验'}
      </span> · {Math.ceil(seconds)} s
      <div style={{ width: `${Math.max(0, 100 - (100 * seconds) / (job.end - job.start))}%` }} />
    </div>
  );
}
function Inventory({ g }: GameProps) {
  const p = g.profile;
  const ids = p.engines.map((_, i) => i + 3).reverse();
  if (p.owned[1] & 4) ids.push(2);
  ids.push(1);
  return (
    <div className="inventory">
      <SectionTitle name={`引擎库 · ${p.engines.length} 台自研引擎`} sub="INVENTORY" />
      <div className="engine-list">
        {ids.map((id) => {
          const { name, engine: e } = part(p, 1, id);
          const equipped = p.gear[1] === id || (id > 2 && p.gear[8] === id);
          return (
            <article key={id}>
              <div className="engine-name">
                <Fan size={25} />
                <b>{name}</b>
                <small>
                  {e ? '#' + e.serial.toString(16).toUpperCase() : id === 1 ? '初始配置' : '标准型号'}
                </small>
              </div>
              <p>
                {e
                  ? `${theories[e.theory]} · ${materials[e.mat][0]} Q${e.quality} · ${e.time}s`
                  : id === 1
                    ? '标准推进器 · 初代机型'
                    : '离子推进器 · 增强机型'}
              </p>
              <dl className="eng-specs">
                <div>
                  <dt>最大速度</dt>
                  <dd>
                    {fmt(e?.top ?? (id === 1 ? 1280 : 1540))} <i>m/s</i>
                  </dd>
                </div>
                <div>
                  <dt>最小速度</dt>
                  <dd>
                    {e?.low ?? (id === 1 ? 12 : 9)} <i>m/s</i>
                  </dd>
                </div>
                <div>
                  <dt>加速度</dt>
                  <dd>
                    {e?.accel ?? (id === 1 ? 86 : 108)} <i>m/s²</i>
                  </dd>
                </div>
              </dl>
              <p>基础能力 · 推进与制动</p>
              <p className="ability">
                <Zap size={15} />
                {e ? `${abilities[e.ability]} · ${perks[e.ability]}` : '标准脉冲'}
              </p>
              <button
                className="cut secondary"
                disabled={equipped || !!g.frame.mode}
                onClick={() => g.act(Act.Equip, 1, id)}
              >
                {equipped ? (
                  <>
                    <Check size={16} />
                    已装配
                  </>
                ) : g.frame.mode ? (
                  '请返回整备库装配'
                ) : (
                  '装配为主引擎'
                )}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
export function Research({ g }: GameProps) {
  const [kind, setKind] = useState(3),
    [mat, setMat] = useState(0),
    [theory, setTheory] = useState(0),
    [time, setTime] = useState(5);
  const [t, setT] = useState(0),
    [m, setM] = useState(0);
  const p = g.profile;
  const level = p.mats[m];
  const maxed = level === 5;
  const unlocked = (i: number) => !!(p.theories & (1 << i));
  const id = kind === 1 ? m : kind === 2 ? t : theory;
  const cost = researchCost(p, kind, id, time);
  const ability = (Math.floor(theory / 6) + mat) % 6;
  const material = materialProperties(m, level);
  const power = materialProperties(mat, p.mats[mat]).power + time * 5 + (theory % 6) * 98;
  const enough = p.credits >= cost.credits && p.ore >= cost.ore;
  const denial =
    kind === 1 && maxed
      ? '品质已达上限'
      : kind === 2 && unlocked(t)
        ? '理论已掌握'
        : kind === 2 && t % 6 !== 0 && !unlocked(t - 1)
          ? '请先研究前置理论'
          : p.job.kind
            ? '已有研发任务进行中'
            : !enough
              ? '资源不足'
              : '';
  const previous = useRef(p.engines.length);
  useEffect(() => {
    if (p.engines.length > previous.current && kind === 3) setKind(4);
    previous.current = p.engines.length;
  }, [kind, p.engines.length]);
  return (
    <main className="work-page research-page">
      <div className="research-wrap">
        <header className="research-head">
          <div className="research-tabs">
            {sections.map(([title, Icon], i) => (
              <button key={title} aria-pressed={kind === i + 1} onClick={() => setKind(i + 1)}>
                <Icon size={18} />
                {title}
              </button>
            ))}
          </div>
          <Queue g={g} />
        </header>
        {kind === 4 ? (
          <Inventory g={g} />
        ) : (
          <div className="rd-grid" key={kind}>
            <section className="library">
              {kind === 1 ? (
                <>
                  <SectionTitle name="材料库" sub="MATERIALS" />
                  <div className="materials-cards">
                    {materials.map(([n, symbol], i) => (
                      <button key={n} aria-pressed={m === i} onClick={() => setM(i)}>
                        <span className={'metal metal-' + i}>
                          <Boxes size={41} />
                          <small>{symbol}</small>
                        </span>
                        <span>
                          <b>{n}</b>
                          <small>{p.mats[i] ? `品质 Q${p.mats[i]}` : '待研发'}</small>
                        </span>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                  </div>
                </>
              ) : kind === 2 ? (
                <>
                  <SectionTitle name="理论库" sub={`${theories.filter((_, i) => unlocked(i)).length} / 24`} />
                  <div className="theory-tree">
                    {disciplines.map((d, j) => (
                      <div key={d}>
                        <h3>{d}</h3>
                        <div>
                          {theories.slice(j * 6, j * 6 + 6).map((name, i) => {
                            const a = j * 6 + i;
                            return (
                              <button
                                className={unlocked(a) ? 'known' : ''}
                                key={name}
                                aria-pressed={t === a}
                                onClick={() => setT(a)}
                              >
                                {unlocked(a) ? (
                                  <Check size={14} />
                                ) : !unlocked(a - 1) ? (
                                  <LockKeyhole size={12} />
                                ) : (
                                  <Atom size={14} />
                                )}
                                <span>{name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <SectionTitle name="引擎模拟" sub="ENGINE LAB" />
                  <div className="blueprint">
                    <Blueprint />
                  </div>
                  <div className="estimates">
                    <div>
                      <small>最大速度 · m/s</small>
                      <b>
                        {1320 + power} – {1489 + power}
                      </b>
                    </div>
                    <div>
                      <small>最小速度 · m/s</small>
                      <b>3 – 17</b>
                    </div>
                    <div>
                      <small>加速度 · m/s²</small>
                      <b>
                        {93 + Math.floor(power / 13)} – {119 + Math.floor(power / 13)}
                      </b>
                    </div>
                  </div>
                  <div className="traits">
                    <p>
                      <Cpu size={16} />
                      基础能力<span>推进与制动</span>
                    </p>
                    <p>
                      <Zap size={16} />
                      特殊能力
                      <span>
                        {abilities[ability]} · {perks[ability]}
                      </span>
                    </p>
                  </div>
                </>
              )}
            </section>
            <section className="workbench">
              {kind === 3 ? (
                <>
                  <h2>自定义引擎</h2>
                  <p className="muted desc">
                    组合已掌握的理论与材料。更高品质的材料和更长的思考时间将提升引擎性能。
                  </p>
                  <label>
                    理论基础
                    <select value={theory} onChange={(e) => setTheory(+e.target.value)}>
                      {theories.map(
                        (n, i) =>
                          unlocked(i) && (
                            <option key={n} value={i}>
                              {n}
                            </option>
                          ),
                      )}
                    </select>
                  </label>
                  <label>
                    核心材料
                    <select value={mat} onChange={(e) => setMat(+e.target.value)}>
                      {materials.map(
                        ([n], i) =>
                          !!p.mats[i] && (
                            <option key={n} value={i}>
                              {n} · Q{p.mats[i]}
                            </option>
                          ),
                      )}
                    </select>
                  </label>
                  <label>
                    投入思考时间 <b>{time} s</b>
                    <input
                      type="range"
                      min="5"
                      max="60"
                      step="5"
                      value={time}
                      onChange={(e) => setTime(+e.target.value)}
                    />
                  </label>
                </>
              ) : kind === 1 ? (
                <>
                  <h2>{materials[m][0]}</h2>
                  <p className="muted desc">{materials[m][2]}</p>
                  <div className="bench-stats">
                    <span>
                      品质
                      <b>
                        Q{level}
                        {!maxed && ` → Q${level + 1}`}
                      </b>
                    </span>
                    <span>
                      密度<b>{material.density} g/cm³</b>
                    </span>
                    <span>
                      抗拉强度<b>{material.strength} MPa</b>
                    </span>
                    <span>
                      耐热上限<b>{material.heat} K</b>
                    </span>
                  </div>
                  {level > 0 && (
                    <button
                      className="text-action"
                      onClick={() => {
                        setMat(m);
                        setKind(3);
                      }}
                    >
                      用此材料研发引擎
                      <ChevronRight size={15} />
                    </button>
                  )}
                </>
              ) : (
                <>
                  <h2>{theories[t]}</h2>
                  <p className="muted desc">{theoryText[t]}</p>
                  <div className="bench-stats">
                    <span>
                      学科<b>{disciplines[Math.floor(t / 6)]}</b>
                    </span>
                    <span>
                      研究层级<b>{(t % 6) + 1} / 6</b>
                    </span>
                    <span>
                      前置理论<b>{t % 6 ? theories[t - 1] : '基础理论'}</b>
                    </span>
                    <span>
                      引擎速度增益<b>+{98 * (t % 6)} m/s</b>
                    </span>
                  </div>
                  {unlocked(t) && (
                    <button
                      className="text-action"
                      onClick={() => {
                        setTheory(t);
                        setKind(3);
                      }}
                    >
                      用此理论研发引擎
                      <ChevronRight size={15} />
                    </button>
                  )}
                </>
              )}
              <footer>
                <div className="lab-cost">
                  {denial === '理论已掌握' || denial === '品质已达上限' ? null : (
                    <>
                      <Money {...cost} />
                      <span>
                        <Clock3 size={15} />
                        {cost.duration} s
                      </span>
                    </>
                  )}
                </div>
                <ActionButton
                  disabled={!!denial}
                  onClick={() => g.act(Act.Research, kind, id, kind === 3 ? mat : 0, time)}
                >
                  {denial ||
                    (kind === 3 ? '开始研发' : kind === 1 ? (level ? '提升品质' : '研发材料') : '研究理论')}
                </ActionButton>
              </footer>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
