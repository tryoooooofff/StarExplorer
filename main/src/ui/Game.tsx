'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CheckCircle2, TriangleAlert } from 'lucide-react';
import { GameClient } from '@/game/client';
import { Act } from '@/game/wire';
import { Header, HangarUI } from './Hangar';
import { Dialogs } from './Dialogs';
import { Parts } from './Parts';
import { Research } from './Research';
import { StarMap } from './StarMap';
import { FlightUI } from './FlightUI';

const initial = () => 0;
export function Game() {
  const [g] = useState(() => new GameClient());
  const canvas = useRef<HTMLCanvasElement>(null);
  useSyncExternalStore(g.subscribe, g.snapshot, initial);
  useEffect(() => {
    const disconnect = g.connect();
    let stopped = false,
      unmount: (() => void) | undefined;
    void import('@/three/stage').then(({ mount }) => {
      if (!stopped && canvas.current) unmount = mount(canvas.current, g);
    });
    function keyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
      const key = e.code;
      if (key === 'Escape') {
        if (g.sheet) g.open(null);
        else if (g.tab !== 'hangar') g.page('hangar');
        else if (g.build !== -1) g.choose(-1);
        else if (g.frame.mode) g.open('pause');
        return;
      }
      if ((e.target as HTMLElement)?.matches('input,textarea,select') || g.sheet) return;
      if (key === 'KeyM' && !e.repeat) {
        g.page(g.tab === 'map' ? 'hangar' : 'map');
        return;
      }
      if (g.tab !== 'hangar') return;
      if (key === 'KeyR' && !e.repeat) {
        g.reset();
        return;
      }
      if (g.frame.mode !== 1) return;
      if (
        [
          'KeyW',
          'KeyS',
          'KeyQ',
          'KeyE',
          'KeyA',
          'KeyD',
          'ShiftLeft',
          'ShiftRight',
          'Space',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
        ].includes(key)
      ) {
        e.preventDefault();
        g.key(key, true);
        return;
      }
      if (e.repeat) return;
      if (key === 'KeyG') g.act(Act.Land);
      if (key === 'KeyC') g.act(Act.Cryo);
      if (key === 'KeyF') g.act(Act.Probe);
    }
    function keyUp(e: KeyboardEvent) {
      g.key(e.code, false);
    }
    function handleBackground() {
      if (document.hidden && g.frame.mode === 1 && !g.blocked) g.open('pause');
    }
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    document.addEventListener('visibilitychange', handleBackground);
    return () => {
      stopped = true;
      unmount?.();
      disconnect();
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      document.removeEventListener('visibilitychange', handleBackground);
    };
  }, [g]);
  const playing = !!g.frame.mode;
  return (
    <div
      className={`game ${playing ? 'playing' : ''} tab-${g.tab}`}
      data-network={g.status}
      data-mode={g.frame.mode}
    >
      <div className="panorama">
        <div className="moon" />
      </div>
      <canvas
        ref={canvas}
        className="viewport"
        aria-label={playing ? '三维星球与驾驶舱' : '飞船三维预览，拖拽旋转，滚轮缩放'}
      />
      <div className="hold-ship" />
      <div className="scene-shade" />
      {(!playing || g.tab !== 'hangar') && <Header g={g} />}
      {g.tab === 'research' ? (
        <Research g={g} />
      ) : g.tab === 'map' ? (
        <StarMap g={g} />
      ) : playing ? (
        <FlightUI g={g} />
      ) : (
        <HangarUI g={g} />
      )}
      {g.sheet === 'parts' && <Parts g={g} />}
      <Dialogs g={g} />
      {g.notice && (
        <div key={g.notice} className={`notice ${g.warning ? 'warn' : ''}`} role="status">
          {g.warning ? <TriangleAlert size={17} /> : <CheckCircle2 size={17} />}
          {g.notice}
        </div>
      )}
    </div>
  );
}
