import { useRef, type ReactNode } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Atom,
  BatteryCharging,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Crosshair,
  Factory,
  FlaskConical,
  HeartPulse,
  Pause,
  Pickaxe,
  Radar,
  Rocket,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Snowflake,
  Zap,
} from 'lucide-react';
import { air, fmt, planetName, safe, scanned, structures, weather } from '@/game/catalog';
import { Act } from '@/game/wire';
import { Key, Money, OrbitIcon, Stock, type GameProps } from './atoms';

function Hold({
  g,
  code,
  title,
  children,
}: GameProps & { code: string; title: string; children: ReactNode }) {
  const until = useRef(0);
  const release = () => {
    const ms = until.current - performance.now();
    if (ms > 0)
      setTimeout(() => {
        if (performance.now() >= until.current - 3) g.key(code, false);
      }, ms + 3);
    else g.key(code, false);
  };
  return (
    <button
      aria-label={title}
      title={title}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        until.current = performance.now() + 260;
        g.key(code, true);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      {children}
    </button>
  );
}
function Status({ g }: GameProps) {
  const f = g.frame;
  return (
    <div className="vitals">
      <div>
        <HeartPulse size={17} />
        <span>
          <i style={{ width: Math.max(0, f.hp) + '%' }} />
        </span>
        <b>{Math.ceil(f.hp)}</b>
      </div>
      <div>
        <Zap size={16} />
        <span>
          <i style={{ width: f.stamina + '%' }} />
        </span>
        <b>{Math.ceil(f.stamina)}</b>
      </div>
    </div>
  );
}
function Survey({ g }: GameProps) {
  const f = g.frame,
    v = g.planet,
    p = g.profile,
    known = scanned(p) && !!v;
  const inSight = f.pitch <= -0.88;
  return (
    <section className="survey">
      <div className="target-heading">
        <button title="对准星球 (R)" aria-label="对准星球" onClick={() => g.act(Act.Align)}>
          <Crosshair size={16} />
        </button>
        <b>{planetName(f.dest)}</b>
        <span>
          {f.altitude < 1000 ? Math.ceil(f.altitude) + ' m' : (f.altitude / 1000).toFixed(1) + ' km'}
        </span>
      </div>
      {known && (
        <>
          <div className="weather">
            {air[v.air]}　{v.temp} °C　{weather[v.weather]}
          </div>
          <div className={'landing-info ' + (safe(v) ? 'safe' : 'unsafe')}>
            {safe(v) ? (
              <>
                <CheckCircle2 size={13} />
                允许降落
              </>
            ) : (
              <>
                <ShieldAlert size={14} />
                环境恶劣，禁止降落
              </>
            )}
          </div>
        </>
      )}
      {f.probe > 0 ? (
        <div className="scanning">
          <Radar size={17} />
          探测中 · {f.probe.toFixed(1)} s<div style={{ width: `${100 - f.probe * 40}%` }} />
        </div>
      ) : !inSight && !known ? (
        <button className="hud-action" onClick={() => g.act(Act.Align)}>
          <Key>R</Key>对准星球
        </button>
      ) : !known ? (
        <button className="hud-action" onClick={() => g.act(Act.Probe)}>
          <Key>F</Key>发射探测球
        </button>
      ) : safe(v) ? (
        <button className="hud-action" onClick={() => g.act(Act.Land)}>
          <Key>G</Key>
          {f.auto ? '取消辅助' : '辅助降落'}
        </button>
      ) : (
        <button className="hud-action" onClick={() => g.page('map')}>
          <Key>M</Key>更换目标
        </button>
      )}
    </section>
  );
}
function FlightHUD({ g }: GameProps) {
  const f = g.frame;
  const heading = Math.floor((360 + (f.yaw * 180) / Math.PI) % 360);
  const warning = f.pod
    ? '休眠中'
    : f.stamina < 23
      ? '精力过低'
      : f.damaged
        ? '过载损伤'
        : f.flare
          ? '着陆调平'
          : f.heat > 0.24
            ? '进入大气层'
            : f.auto
              ? '降落辅助'
              : f.boost
                ? '超推模式'
                : '';
  return (
    <>
      <div className="heat-glow" style={{ opacity: f.heat }} />
      <div className="dark-warning" style={{ opacity: Math.max(0, 1 - f.stamina / 35) }} />
      {f.damaged && <div className="phys-damage" />}
      <Status g={g} />
      <div className="compass">
        <span style={{ backgroundPositionX: `${-heading * 2}px` }} />
        <b>{`${heading}`.padStart(3, '0')}°</b>
      </div>
      {warning && (
        <div className={'flight-warning ' + (f.damaged || f.stamina < 23 ? 'alert' : '')}>
          <Activity size={15} />
          {warning}
        </div>
      )}
      <div className="reticle">
        <i />
      </div>
      <div className="velocity">
        <div className="velocity-read">
          <b>{fmt(Math.round(f.speed))}</b> m/s <span>{f.g.toFixed(2)} G</span>
        </div>
        <div className="throttle">
          <i style={{ width: `${Math.min(100, (100 * f.speed) / g.profile.stats[0])}%` }} />
        </div>
        <div className="thrust-buttons">
          <Hold g={g} code="KeyW" title="推进">
            <ChevronUp size={17} />
            推进
          </Hold>
          <Hold g={g} code="KeyS" title="减速">
            <ChevronDown size={17} />
            减速
          </Hold>
        </div>
      </div>
      <div className="touch-roll">
        <Hold g={g} code="KeyQ" title="左滚转">
          <RotateCcw size={17} />
        </Hold>
        <Hold g={g} code="KeyE" title="右滚转">
          <RotateCw size={17} />
        </Hold>
      </div>
      <div className="pilot-hints">
        <span>拖拽转向</span>
        <span>
          <Key>W</Key>
          <Key>S</Key>推进 / 减速
        </span>
        <span>
          <Key>Q</Key>
          <Key>E</Key>滚转
        </span>
        <span>
          <Key>Shift</Key>超推
        </span>
        <span>
          <Key>Space</Key>制动
        </span>
      </div>
      <Survey g={g} />
      {g.profile.gear[5] > 0 && (
        <button className="sleep-btn" onClick={() => g.act(Act.Cryo)}>
          <Snowflake size={16} />
          休眠 <Key>C</Key>
        </button>
      )}
      {f.pod && (
        <div className="pod-cover">
          <Snowflake size={44} />
          <h2>休眠仓已启动</h2>
          <p>
            休眠 {f.cryo.toFixed(0)} 秒 · 安全时长 {g.profile.gear[5] * 20} 秒
          </p>
          <p>
            <BatteryCharging size={16} />
            精力 {Math.round(f.stamina)}%　生命 {Math.ceil(f.hp)}%
          </p>
          <button className="hud-action" onClick={() => g.act(Act.Cryo)}>
            <Key>C</Key>结束休眠
          </button>
        </div>
      )}
    </>
  );
}
function Ground({ g }: GameProps) {
  const s = g.build,
    p = g.profile;
  return (
    <>
      <div className="landing-title">
        <small>地表基地</small>
        <b>{planetName(p.dest)}</b>
        <Stock g={g} />
      </div>
      <div className="construction">
        <small>
          {s === -1
            ? '选择设施，再点选地面建造'
            : structures[s].name + ' · ' + structures[s].effect + ' · 点选空地建造'}
        </small>
        <div className="build-list">
          {structures.map((v, i) => {
            const Icon = [Factory, FlaskConical, Pickaxe][i];
            return (
              <button key={v.name} onClick={() => g.choose(i === s ? -1 : i)} aria-pressed={s === i}>
                <Icon size={22} />
                <span>
                  <b>{v.name}</b>
                  <Money {...v} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <button className="takeoff hud-action" onClick={() => g.act(Act.Takeoff)}>
        <Rocket size={18} />
        起飞
      </button>
      <div className="ground-zoom">
        <button onClick={() => g.reset()}>
          <Crosshair size={18} />
          重置视角
        </button>
      </div>
    </>
  );
}
export function FlightUI({ g }: GameProps) {
  const landed = g.frame.mode === 2;
  return (
    <div className={`pilot-ui ${landed ? 'on-ground' : ''}`}>
      {landed ? <Ground g={g} /> : <FlightHUD g={g} />}
      <div className="flight-menu">
        {landed && (
          <button
            className="icon-btn"
            aria-label="研发中心"
            data-hint="研发中心"
            onClick={() => g.page('research')}
          >
            <Atom />
          </button>
        )}
        <button className="icon-btn" aria-label="星图导航" data-hint="星图 (M)" onClick={() => g.page('map')}>
          <OrbitIcon />
        </button>
        <button
          className="icon-btn"
          aria-label="操作说明"
          data-hint="操作说明"
          onClick={() => g.open('help')}
        >
          <CircleHelp />
        </button>
        <button className="icon-btn" aria-label="暂停" data-hint="暂停 (Esc)" onClick={() => g.open('pause')}>
          <Pause />
        </button>
      </div>
      {!landed && (
        <div className="touch-thrusters">
          <Hold g={g} code="ShiftLeft" title="超推">
            <ArrowUp size={14} />
            超推
          </Hold>
          <Hold g={g} code="Space" title="制动">
            <ArrowDown size={14} />
            制动
          </Hold>
        </div>
      )}
    </div>
  );
}
