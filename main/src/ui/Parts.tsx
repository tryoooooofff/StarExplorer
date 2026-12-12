import { Check, ChevronRight, LockKeyhole, Plus, Zap } from 'lucide-react';
import { abilities, fmt, options, part, perks, slotHints, slotNames } from '@/game/catalog';
import { Act } from '@/game/wire';
import { Close, GearIcon, Money, SectionTitle, type GameProps } from './atoms';
import { shipStats } from './Hangar';

export function Parts({ g }: GameProps) {
  const p = g.profile,
    s = g.slot,
    current = p.gear[s],
    engine = s === 1 || s === 8;
  const locked = s === 8 && p.gear[0] === 1;
  const ids = Array.from({ length: options[s].length + (engine ? p.engines.length : 0) }, (_, i) => i).filter(
    (i) => s >= 5 || i !== 0,
  );
  const used = p.gear.slice(5, 8).filter(Boolean).length;
  return (
    <aside className="parts-panel sheet" aria-label="飞船改装">
      <header className="sheet-head">
        <SectionTitle name="飞船改装" sub="LOADOUT" />
        <Close onClick={() => g.open(null)} />
      </header>
      <div className="parts-body" key={s}>
        <div className="full-stats">
          {shipStats.map(([label, u], i) => (
            <div key={i}>
              <small>{label}</small>
              <b>
                {fmt(p.stats[i])} <i>{u}</i>
              </b>
            </div>
          ))}
          <div>
            <small>内舱占用</small>
            <b>
              {used} / {p.stats[7]}
            </b>
          </div>
        </div>
        <h3 className="subhead">
          模块槽位<span>{p.gear.filter(Boolean).length} 已装配</span>
        </h3>
        <div className="slot-switcher">
          {slotNames.map((name, i) => (
            <button key={name} aria-pressed={s === i} onClick={() => g.open('parts', i)}>
              {i === 8 && p.gear[0] === 1 ? <LockKeyhole size={16} /> : <GearIcon slot={i} size={17} />}
              <span>{name}</span>
              {!p.gear[i] && <i />}
            </button>
          ))}
        </div>
        <h3 className="subhead">
          {slotNames[s]}
          {engine && (
            <button className="text-action" onClick={() => g.page('research')}>
              <Plus size={15} />
              研发引擎
            </button>
          )}
        </h3>
        <p className="muted desc">{slotHints[s]}</p>
        {locked ? (
          <button className="upgrade-frame" onClick={() => g.open('parts', 0)}>
            <LockKeyhole size={19} />
            先升级基础框架，解锁副引擎
            <ChevronRight size={15} />
          </button>
        ) : (
          <div className="part-items">
            {ids.map((v) => {
              const item = part(p, s, v),
                active = v === current;
              return (
                <button
                  className={'part-item ' + (active ? 'equipped' : '')}
                  key={v}
                  disabled={active}
                  onClick={() => g.act(Act.Equip, s, v)}
                >
                  <span className="part-data">
                    <b>{item.name}</b>
                    {!!item.spec && <small>{item.spec}</small>}
                    {item.engine && (
                      <small className="special">
                        <Zap size={11} />
                        {abilities[item.engine.ability]} · {perks[item.engine.ability]}
                      </small>
                    )}
                  </span>
                  <span className="part-action">
                    {active ? (
                      <span>
                        <Check size={15} />
                        当前
                      </span>
                    ) : (
                      <>
                        {!!item.credits && <Money {...item} />}
                        <span>
                          {v === 0 ? '卸下' : item.credits ? '购买并装配' : '装配'}
                          <ChevronRight size={14} />
                        </span>
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
