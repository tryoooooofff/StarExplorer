import {
  BookOpenText,
  ChevronUp,
  ChevronsUp,
  Gauge,
  Info,
  Move3D,
  RotateCcw,
  ScrollText,
  Settings,
  Shield,
  UserRound,
} from 'lucide-react';
import type { Tab } from '@/game/client';
import { fmt, part, slotNames } from '@/game/catalog';
import { Act } from '@/game/wire';
import {
  ActionButton,
  Delta,
  Key,
  OrbitIcon,
  Stock,
  TechIcon,
  ToolIcon,
  Wing,
  type GameProps,
} from './atoms';

const tabs = [
  ['hangar', Delta, '飞船整备'],
  ['research', TechIcon, '研发中心'],
  ['map', OrbitIcon, '星图导航'],
] as const;
export function Header({ g }: GameProps) {
  const inFlight = !!g.frame.mode;
  const nav = (tab: Tab) => {
    g.page(tab);
  };
  return (
    <header className="game-header">
      <div className="system-menu">
        <button
          className="icon-btn"
          data-hint="玩家账号"
          aria-label="玩家账号"
          onClick={() => g.open('account')}
        >
          <UserRound />
        </button>
        <button className="icon-btn" data-hint="设置" aria-label="设置" onClick={() => g.open('settings')}>
          <Settings />
        </button>
        <button className="icon-btn" data-hint="更新日志" aria-label="更新日志" onClick={() => g.open('log')}>
          {g.newLog && <i className="unread" />}
          <ScrollText />
        </button>
      </div>
      <nav className="navigation" aria-label="主导航">
        {tabs.map(([id, I, label]) => (
          <button
            key={id}
            aria-current={g.tab === id ? 'page' : undefined}
            className={g.tab === id ? 'active' : ''}
            onClick={() => nav(id)}
          >
            <I />
            <span>
              {id === 'hangar' && inFlight ? (g.frame.mode === 2 ? '返回地表' : '返回驾驶舱') : label}
            </span>
            {id === 'research' && !!g.profile.job.kind && <i className="busy-dot" />}
          </button>
        ))}
      </nav>
      <Stock g={g} />
    </header>
  );
}
function MouseIcon({ wheel }: { wheel?: boolean }) {
  return (
    <svg
      width="18"
      height="21"
      viewBox="0 0 18 22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      aria-hidden="true"
    >
      <rect x="2.4" y="1.1" width="13.2" height="19.8" rx="6.35" />
      {wheel ? (
        <path d="M9 5v4.4" strokeWidth="2.15" strokeLinecap="round" />
      ) : (
        <>
          <path d="M9 1.1v8H2.6" />
          <path d="M8.8 1.5V9H2.7V7a6 6 0 0 1 6.1-5.5Z" fill="currentColor" />
        </>
      )}
    </svg>
  );
}
function GravityIcon({ size = 17 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      width={size}
      height={size}
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10 14V2l-4 4m4-4 4 4M6 10c-2.3.5-4 1.7-4 3 0 1.8 3.6 3.3 8 3.3s8-1.5 8-3.3c0-1.3-1.6-2.5-4-3" />
    </svg>
  );
}
export const shipStats = [
  ['最大速度', 'm/s', Gauge],
  ['最小速度', 'm/s', ChevronUp],
  ['加速度', 'm/s²', ChevronsUp],
  ['反重力', 'G', GravityIcon],
  ['总防护', 'SP', Shield],
  ['耐热上限', 'K', Shield],
  ['耐压上限', 'MPa', Shield],
] as const;
export function HangarUI({ g }: GameProps) {
  const p = g.profile,
    parts = g.sheet === 'parts';
  return (
    <>
      {(g.prefs.markers || parts) && (
        <div className="markers">
          {slotNames.map((name, i) => {
            if (i === 8 && p.gear[0] === 1) return null;
            return (
              <button
                aria-label={`${name}：${part(p, i).name}`}
                key={name}
                ref={(el) => {
                  g.markers[i] = el;
                }}
                className={`marker ${parts ? (g.slot === i ? 'highlight' : 'low') : ''}`}
                onClick={() => g.open('parts', i)}
              >
                <span className="beacon" style={{ animationDelay: `${i * -0.33}s` }} />
                <span className="marker-tip">
                  <Info size={15} />
                  <b>{name}</b>
                  <span>{part(p, i).name}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {!parts && (
        <div className="hangar-ui">
          <section className="identity" aria-label="飞船属性">
            <div className="class-label">
              <Wing />
              {['', '轻型探索舰', '中型探索舰', '重型探索舰'][p.gear[0]]}
            </div>
            <div className="ship-name">
              <h1>先锋号</h1>
              <span>MK-{['', 'I', 'II', 'III'][p.gear[0]]}</span>
            </div>
            <dl className="metrics">
              {[0, 2, 3, 4].map((i) => {
                const [name, unit, I] = shipStats[i];
                return (
                  <div key={i}>
                    <dt>
                      <I size={17} />
                      {name}
                    </dt>
                    <dd>
                      {fmt(p.stats[i])}
                      <small>{unit}</small>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
          <div className="view-tools">
            <span>
              <MouseIcon />
              拖拽旋转
            </span>
            <span>
              <MouseIcon wheel />
              滚轮缩放
            </span>
            <span className="mobile-hint">
              <Move3D size={17} />
              滑动旋转 · 双指缩放
            </span>
            <button onClick={() => g.reset()} aria-label="重置视角">
              <Key>R</Key>
              <RotateCcw className="touch-icon" size={15} />
              重置视角
            </button>
          </div>
          <div className="main-actions">
            <button className="cut secondary" onClick={() => g.open('parts')}>
              <ToolIcon />
              <span>飞船改装</span>
            </button>
            <ActionButton className="launch" onClick={() => g.act(Act.Launch)}>
              开始航行
            </ActionButton>
          </div>
          {p.job.kind !== 0 && (
            <button className="activity" onClick={() => g.page('research')}>
              <BookOpenText size={15} />
              研发进行中
            </button>
          )}
        </div>
      )}
    </>
  );
}
