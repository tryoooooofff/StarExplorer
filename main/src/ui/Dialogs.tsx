import { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronRight,
  Cloud,
  CloudOff,
  House,
  Maximize,
  PencilLine,
  Play,
  Settings,
  UserRound,
} from 'lucide-react';
import { Act } from '@/game/wire';
import { scanned } from '@/game/catalog';
import { ActionButton, Close, Key, SectionTitle, type GameProps } from './atoms';

function Account({ g }: GameProps) {
  const p = g.profile;
  const [name, setName] = useState(p.name);
  const [editing, setEditing] = useState(false);
  return (
    <>
      <div className="pilot">
        <div className="portrait">
          <UserRound size={34} />
        </div>
        <div>
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                g.rename(name);
                setEditing(false);
              }}
            >
              <input
                autoFocus
                aria-label="驾驶员呼号"
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <button aria-label="保存呼号" type="submit">
                <Check size={18} />
              </button>
            </form>
          ) : (
            <button onClick={() => setEditing(true)}>
              {p.name}
              <PencilLine size={16} />
            </button>
          )}
          <small>PILOT ID · {g.id}</small>
        </div>
      </div>
      <div className="record-row">
        <span>
          探索时长
          <b>
            {Math.floor(p.played / 60)} <i>min</i>
          </b>
        </span>
        <span>
          已探测星球<b>{Array.from({ length: 96 }, (_, i) => scanned(p, i)).filter(Boolean).length}</b>
        </span>
        <span>
          研发引擎<b>{p.engines.length}</b>
        </span>
        <span>
          地表设施<b>{p.sites.length}</b>
        </span>
      </div>
      <div className="cloud-state">
        {g.status === 'live' ? <Cloud size={20} /> : <CloudOff size={20} />}
        {g.status === 'live'
          ? '在线 · 自动存档'
          : g.status === 'boot'
            ? '正在接入星际网络'
            : '本地模拟 · 存档仅在此浏览器生效'}
      </div>
      <p className="muted">
        {g.status === 'local'
          ? '当前使用独立本地进度。联网后优先读取服务器存档。'
          : '驾驶员凭据保存在当前浏览器。请勿清除站点数据，以免失去存档访问权。'}
      </p>
    </>
  );
}
function SettingsPanel({ g }: GameProps) {
  const prefs = g.prefs;
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      g.toast('当前浏览器不支持全屏模式', true);
    }
  };
  return (
    <div className="prefs">
      <div className="option">
        <span>渲染质量</span>
        <div className="segments">
          {['节能', '均衡', '高清'].map((label, i) => (
            <button
              key={label}
              aria-pressed={prefs.quality === i}
              onClick={() => g.configure({ quality: i })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <label className="option">
        <span>视角灵敏度</span>
        <input
          type="range"
          min={0.3}
          max={2}
          step={0.1}
          value={prefs.sensitivity}
          onChange={(e) => g.configure({ sensitivity: Number(e.target.value) })}
        />
        <b>{prefs.sensitivity.toFixed(1)}×</b>
      </label>
      <label className="option">
        <span>界面音效</span>
        <input
          type="range"
          min={0}
          max={100}
          value={prefs.volume}
          onChange={(e) => g.configure({ volume: +e.target.value })}
          onPointerUp={() => g.tone()}
        />
        <b>{prefs.volume}%</b>
      </label>
      {(
        [
          ['markers', '显示模块光点'],
          ['motion', '动态星尘与镜头晃动'],
          ['invert', '反转飞行俯仰'],
        ] as const
      ).map(([k, label]) => (
        <div key={k} className="option">
          <span>{label}</span>
          <button
            aria-label={label}
            role="switch"
            aria-checked={prefs[k]}
            className="toggle"
            onClick={() => g.configure({ [k]: !prefs[k] })}
          />
        </div>
      ))}
      <div className="setting-actions">
        <button onClick={() => g.open('help')}>
          <BookOpen size={16} />
          操作说明
        </button>
        <button onClick={fullscreen}>
          <Maximize size={16} />
          切换全屏
        </button>
      </div>
    </div>
  );
}
function Help() {
  return (
    <div className="guide">
      <p className="muted">
        从地球轨道起步。对准星球发射探测球，等待回传后再推进。环境适宜时可手动俯冲或开启辅助降落。进入大气层后会自动减速。
      </p>
      {[
        ['W / S', '推进 / 减速'],
        ['Shift / Space', '超推 / 制动'],
        ['↑ ↓ / A D', '俯仰 / 偏航'],
        ['Q / E', '左滚 / 右滚'],
        ['F / G', '发射探测球 / 辅助降落'],
        ['R', '重置视角 / 对准星球'],
        ['C', '休眠 / 唤醒（需休眠仓）'],
        ['M / Esc', '星图 / 暂停或返回'],
      ].map(([k, v]) => (
        <div key={k}>
          <Key>{k}</Key>
          {v}
        </div>
      ))}
      <p className="muted">
        也可以拖动屏幕转向，按住速度控制按钮飞行。着陆后选择设施，再点选空地建造。每 10 秒自动结算基地收益。
      </p>
    </div>
  );
}
function Log() {
  return (
    <div className="log-entries">
      <article>
        <small>V1.0.0　·　当前版本</small>
        <h3>轨道与地表</h3>
        <p>
          三级星图开放 16 个恒星系。使用探测球读取大气、温度和天气，在适宜的星球建立工厂、实验室和采矿区。
        </p>
      </article>
      <article>
        <small>V0.9.0</small>
        <h3>引擎实验室</h3>
        <p>新增 6 种材料和 24 项科学理论。投入不同的实验时间，制造具备专属特性的引擎。</p>
      </article>
      <article>
        <small>V0.8.0</small>
        <h3>先锋号交付</h3>
        <p>整备库支持自由旋转、缩放与模块替换。升级框架可扩展内部舱位和引擎挂点。</p>
      </article>
      <a className="text-action" href="/space/credits.txt" target="_blank" rel="noreferrer">
        天文贴图与字体授权说明
        <ChevronRight size={14} />
      </a>
    </div>
  );
}
const titles = {
  account: ['玩家账号', 'PILOT'],
  settings: ['系统设置', 'SETTINGS'],
  help: ['操作说明', 'CONTROLS'],
  log: ['更新日志', 'CHANGELOG'],
  pause: ['已暂停', 'PAUSED'],
} as const;
export function Dialogs({ g }: GameProps) {
  const id = g.sheet;
  if (!id || id === 'parts') return null;
  const close = () => g.open(null);
  return (
    <div
      className="scrim"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section role="dialog" aria-modal="true" aria-label={titles[id][0]} className={`dialog sheet ${id}`}>
        <header className="sheet-head">
          <SectionTitle name={titles[id][0]} sub={titles[id][1]} />
          <Close onClick={close} />
        </header>
        <div className="dialog-content">
          {id === 'account' ? (
            <Account g={g} />
          ) : id === 'settings' ? (
            <SettingsPanel g={g} />
          ) : id === 'help' ? (
            <Help />
          ) : id === 'log' ? (
            <Log />
          ) : (
            <div className="pause-actions">
              <ActionButton onClick={close}>
                <Play size={18} />
                继续游戏
              </ActionButton>
              <button onClick={() => g.open('help')}>
                <BookOpen size={18} />
                操作说明
              </button>
              <button onClick={() => g.open('settings')}>
                <Settings size={18} />
                系统设置
              </button>
              <button onClick={() => g.act(Act.Dock)}>
                <House size={18} />
                返回整备库
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
