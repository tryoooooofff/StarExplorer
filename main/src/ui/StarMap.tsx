import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Crosshair, LocateFixed, Orbit, Radio, ScanLine } from 'lucide-react';
import { air, colorOf, fmt, galaxies, planetName, safe, scanned, systems, weather } from '@/game/catalog';
import { Act, type Planet } from '@/game/wire';
import { random } from '@/three/dust';
import { ActionButton, type GameProps } from './atoms';

const TAU = 2 * Math.PI;
const hues = ['#65b5ff', '#fbba87', '#d2a3ff', '#73dadc'];
function halo(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  const v = c.createRadialGradient(x, y, 0, x, y, r);
  v.addColorStop(0, '#ffffff');
  v.addColorStop(0.085, col);
  v.addColorStop(0.32, col + '60');
  v.addColorStop(1, col + '00');
  c.fillStyle = v;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
// Paint each galaxy once. Only the compressed sprite and orbit positions move per frame.
function spiral(seed: number) {
  const off = document.createElement('canvas');
  off.width = 690;
  off.height = 690;
  const r = random(seed * 13 + 841);
  const c = off.getContext('2d')!,
    color = hues[seed % 4];
  halo(c, 345, 345, 311, color);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 8400; i++) {
    const d = Math.pow(r(), 0.85),
      ang = d * 6.84 + ((i % 3) * TAU) / 3 + (r() - 0.5) * 1.1 + 0.1 * seed;
    const x = 345 + (d * 283 + (r() - 0.5) * 86) * Math.cos(ang),
      y = 345 + (d * 283 + (r() - 0.5) * 92) * Math.sin(ang);
    c.globalAlpha = (1.2 - d) * (0.15 + r() * 0.69);
    c.fillStyle = i % 4 === 0 ? '#ffeece' : i % 3 === 0 ? 'white' : color;
    const s = 0.87 + r() ** 5 * 3.8;
    c.fillRect(x, y, s, s);
  }
  c.globalAlpha = 0.6;
  halo(c, 345, 345, 87, '#fff1d7');
  return off;
}
const positions = [
  [
    [0.216, 0.323],
    [0.737, 0.27],
    [0.462, 0.668],
    [0.829, 0.697],
  ],
  [
    [0.385, 0.32],
    [0.723, 0.344],
    [0.56, 0.681],
    [0.206, 0.648],
  ],
];
function Chart({
  g,
  level,
  group,
  sys,
  selected,
  hit,
}: GameProps & { level: number; group: number; sys: number; selected: number; hit: (i: number) => void }) {
  const node = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    targets = useRef<(HTMLButtonElement | null)[]>([]);
  const planets = g.systems.get(sys),
    stars = g.stars.get(group);
  const labels =
    level === 0
      ? galaxies
      : level === 1
        ? systems.slice(4 * group, group * 4 + 4)
        : Array.from({ length: 6 }, (_, i) => planetName(sys * 6 + i));
  const current =
    level === 0
      ? Math.floor(g.profile.dest / 24)
      : level === 1
        ? Math.floor(g.profile.dest / 6) - group * 4
        : g.profile.dest - sys * 6;
  useEffect(() => {
    const root = node.current!,
      paper = canvas.current!,
      ctx = paper.getContext('2d')!;
    let raf = 0,
      w = 0,
      h = 0,
      last = 0;
    const spirals = level === 0 ? hues.map((_, i) => spiral(i)) : level === 1 ? [spiral(group)] : [];
    const observer = new ResizeObserver(() => {
      w = root.clientWidth;
      h = root.clientHeight;
      const ratio = Math.min(devicePixelRatio, 1.6);
      paper.width = w * ratio;
      paper.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    });
    observer.observe(root);
    const move = (i: number, x: number, y: number) => {
      const el = targets.current[i];
      if (el) el.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
    };
    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      if (!w || now - last < 34 || document.hidden) return;
      last = now;
      ctx.clearRect(0, 0, w, h);
      const t = g.prefs.motion ? now / 1000 : 0;
      const side = Math.min(w, h),
        mobile = w < 535;
      if (level < 2) {
        ctx.globalCompositeOperation = 'lighter';
        if (level === 1) {
          ctx.save();
          ctx.translate(w / 2, h / 2);
          ctx.rotate(-0.24);
          ctx.scale(1, 0.55);
          ctx.rotate(t * 0.012);
          ctx.globalAlpha = 0.41;
          const d = Math.min(w * 0.62, h * 0.95);
          ctx.drawImage(spirals[0], -d, -d, 2 * d, 2 * d);
          ctx.restore();
        }
        positions[level].forEach(([px, py], i) => {
          if (mobile) {
            px = i % 2 ? 0.736 : 0.251;
            py = i < 2 ? 0.232 : 0.656;
          }
          const star = stars?.[i];
          if (level === 1 && star) {
            const angle = star.anomaly + (star.motion * (now - star.at)) / 1000;
            px = 0.5 + star.radius * Math.cos(angle) * 0.344;
            py = 0.46 + star.radius * Math.sin(angle) * 0.327;
          }
          const x = px * w,
            y = py * h;
          move(i, x, y);
          if (level === 0) {
            const d = side * (mobile ? 0.245 : 0.23) * (i === 0 ? 1.17 : 1);
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(-0.39 + i * 0.22);
            ctx.scale(1, 0.51 + 0.061 * i);
            ctx.rotate(t * 0.023 + i);
            ctx.drawImage(spirals[i], -d, -d, 2 * d, 2 * d);
            ctx.restore();
          } else {
            halo(ctx, x, y, side * 0.128 * Math.sqrt(star?.mass ?? 1), hues[i]);
            ctx.strokeStyle = '#92caff5c';
            ctx.lineWidth = 0.9;
            for (let j = 0; j < 3; j++) {
              const a = j * 1.25 + i + (star?.spin ?? 0) + (t * 0.24) / (j + 1),
                r = side * (0.05 + 0.032 * j);
              ctx.beginPath();
              ctx.ellipse(x, y, r, r * 0.65, 0, 0, TAU);
              ctx.stroke();
              ctx.fillStyle = '#bbdfff';
              ctx.beginPath();
              ctx.arc(x + r * Math.cos(a), y + r * 0.65 * Math.sin(a), 2.6, 0, TAU);
              ctx.fill();
            }
          }
        });
        ctx.globalCompositeOperation = 'source-over';
      } else {
        const rx = w * 0.426,
          ry = h * 0.407,
          cx = w * 0.5,
          cy = h * 0.493;
        const sunR = Math.max(16, Math.min(38, side * 0.055));
        halo(ctx, cx, cy, sunR * 3.55, '#f79a40');
        ctx.beginPath();
        ctx.arc(cx, cy, sunR * 0.76, 0, TAU);
        ctx.fillStyle = '#ffeebf';
        ctx.fill();
        for (let i = 0; i < 6; i++) {
          // Compress radial scale for touch targets, preserve true anomaly and AU readout.
          const b = planets?.[i];
          const dist = 0.263 + i * 0.146;
          const active = selected === sys * 6 + i;
          ctx.strokeStyle = active ? '#ffbf4f9b' : '#abd5ff45';
          ctx.lineWidth = active ? 1.42 : 1;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx * dist, ry * dist, 0, 0, TAU);
          ctx.stroke();
          const angle = b ? b.anomaly + ((now - b.at) / 1000) * b.motion : i * 1.4;
          const x = cx + Math.cos(angle) * rx * dist,
            y = cy + Math.sin(angle) * ry * dist;
          move(i, x, y);
          if (active) {
            ctx.setLineDash([3, 6]);
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(x, y);
            ctx.strokeStyle = '#efb95285';
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      }
    };
    raf = requestAnimationFrame(render);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [level, group, sys, selected, g, planets, stars]);
  return (
    <div ref={node} className={`chart level-${level}`}>
      <canvas ref={canvas} />
      {labels.map((name, i) => {
        const selectedWorld = level === 2 && selected === sys * 6 + i;
        const id = sys * 6 + i;
        const color = level === 2 ? colorOf(id, planets?.[i]) : hues[i];
        return (
          <button
            type="button"
            key={name}
            className={`chart-object ${current === i ? 'present' : ''} ${selectedWorld ? 'selected' : ''}`}
            ref={(el) => {
              targets.current[i] = el;
            }}
            onClick={() => hit(i)}
          >
            {level === 2 && <i style={{ backgroundColor: color, boxShadow: `0 0 15px ${color}66` }} />}
            <span>
              {current === i && <LocateFixed size={13} />}
              {name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
function Target({
  g,
  id,
  v,
  change,
  confirm,
}: GameProps & { id: number; v?: Planet; change: (d: number) => void; confirm: () => void }) {
  const known = scanned(g.profile, id) && !!v;
  return (
    <aside className="target-box sheet">
      <div className="target-title">
        <button onClick={() => change(-1)} aria-label="上一颗星球">
          <ChevronLeft size={19} />
        </button>
        <h2>{planetName(id)}</h2>
        <button onClick={() => change(1)} aria-label="下一颗星球">
          <ChevronRight size={19} />
        </button>
      </div>
      <div className="target-visual">
        <div className="planet-icon" style={{ backgroundColor: colorOf(id, v) }} />
      </div>
      <div className="target-facts">
        <p>
          <Orbit size={16} />
          轨道半径<span>{v ? fmt(v.distance) : '—'} AU</span>
        </p>
        <p>
          <Radio size={16} />
          探测状态<span>{known ? (safe(v) ? '适宜降落' : '环境恶劣') : '未探测'}</span>
        </p>
        {known ? (
          <p>
            <ScanLine size={16} />
            {air[v.air]}
            <span>
              {weather[v.weather]} · {v.temp} °C
            </span>
          </p>
        ) : (
          <small>进入轨道后发射探测球以获取环境数据。</small>
        )}
      </div>
      <ActionButton disabled={g.frame.mode === 2} onClick={confirm}>
        {g.frame.mode === 2
          ? '起飞后可导航'
          : g.profile.dest === id
            ? '返回当前目标'
            : g.frame.mode === 1
              ? '导航至此'
              : '设为导航目标'}
      </ActionButton>
    </aside>
  );
}
export function StarMap({ g }: GameProps) {
  const [level, setLevel] = useState(0),
    [group, setGroup] = useState(0),
    [sys, setSys] = useState(0),
    [selected, setSelected] = useState(g.profile.dest);
  useEffect(() => {
    if (level > 0) {
      const target = level === 1 ? group * 4 : sys;
      g.query(target);
      const i = setInterval(() => g.query(target), 12000);
      return () => clearInterval(i);
    }
  }, [level, group, sys, g]);
  const locate = () => {
    const dest = g.profile.dest;
    setGroup(Math.floor(dest / 24));
    setSys(Math.floor(dest / 6));
    setLevel(2);
    setSelected(dest);
    g.tone();
  };
  const hit = (i: number) => {
    g.tone();
    if (!level) {
      setGroup(i);
      setLevel(1);
    } else if (level === 1) {
      const s = group * 4 + i;
      setSys(s);
      setSelected(Math.floor(g.profile.dest / 6) === s ? g.profile.dest : s * 6 + 2);
      setLevel(2);
    } else setSelected(sys * 6 + i);
  };
  const confirm = () => {
    if (selected !== g.profile.dest) g.act(Act.Navigate, selected);
    g.page('hangar');
  };
  return (
    <main className="work-page map-page">
      <div className="chart-head">
        <button onClick={() => (level ? setLevel(level - 1) : g.page('hangar'))} aria-label="返回上级">
          <ChevronLeft size={19} />
        </button>
        <nav>
          {['宇宙总览', galaxies[group], systems[sys]].slice(0, level + 1).map((label, i) => (
            <button key={i} disabled={i === level} onClick={() => setLevel(i)}>
              {i > 0 && <ChevronRight size={14} />}
              {label}
            </button>
          ))}
        </nav>
        <button onClick={locate} className="locate" title="定位当前目标" aria-label="定位当前目标">
          <Crosshair size={16} />
          <span>定位当前目标</span>
        </button>
      </div>
      <div className="map-content" key={`${group}:${level}:${sys}`}>
        <Chart {...{ g, level, group, sys, selected, hit }} />
        {level === 2 && (
          <Target
            g={g}
            id={selected}
            v={g.systems.get(sys)?.[selected % 6]}
            change={(v) => setSelected(sys * 6 + ((selected + 6 + v) % 6))}
            confirm={confirm}
          />
        )}
      </div>
      {level < 2 && (
        <div className="chart-note">
          <ScanLine size={17} />
          {level ? '选择恒星系，查看行星轨道' : '选择星系，展开恒星分布'}
        </div>
      )}
    </main>
  );
}
