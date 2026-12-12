import { WebGLRenderer } from 'three';
import { Hangar } from './hangar';
import { Flight } from './flight';
import { Software } from './software';
import type { GameClient } from '@/game/client';

/** Both views use one context. UI state never lives in the render loop. */
export function mount(canvas: HTMLCanvasElement, game: GameClient) {
  const options = {
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance' as const,
    stencil: false,
  };
  const context = canvas.getContext('webgl2', options) as WebGL2RenderingContext | null;
  const gl = context ? new WebGLRenderer({ canvas, context, ...options }) : undefined;
  const compat = gl ? undefined : new Software(canvas, game);
  gl?.setClearColor(0x000000, 0);
  const hangar = new Hangar(game);
  let flight: Flight | undefined;
  let last = performance.now(),
    w = 0,
    h = 0,
    quality = -1,
    raf = 0;
  const preload = setTimeout(() => {
    flight ??= new Flight(game);
  }, 1500);
  let previous = -1,
    detail = 1,
    lastResolution = 0,
    renderSpan = 16;
  let fence: WebGLSync | null = null,
    redrawUntil = performance.now() + 1500;
  let oldReset = -1,
    oldCount = -1,
    oldBuild = -1,
    oldSheet = game.sheet;
  function invalidate() {
    redrawUntil = performance.now() + 1590;
  }
  function clearFence() {
    if (fence) context?.deleteSync(fence);
    fence = null;
  }
  const render = (now: number) => {
    raf = requestAnimationFrame(render);
    if (document.hidden || game.tab !== 'hangar') return;
    const cw = canvas.clientWidth,
      ch = canvas.clientHeight,
      mode = game.frame.mode,
      qualitySetting = game.prefs.quality;
    if (!cw || !ch) return;
    const switched = previous !== mode;
    const resize = w !== cw || h !== ch || quality !== qualitySetting;
    if (
      switched ||
      resize ||
      oldReset !== game.resetId ||
      oldSheet !== game.sheet ||
      oldCount !== game.profile.sites.length ||
      oldBuild !== game.build ||
      (game.sheet === 'parts' && !game.prefs.motion)
    ) {
      oldReset = game.resetId;
      oldSheet = game.sheet;
      oldCount = game.profile.sites.length;
      oldBuild = game.build;
      invalidate();
    }
    // During editing, pausing or after the surface camera settles the last frame is reusable.
    if (
      now > redrawUntil &&
      (mode === 2 || (game.sheet && game.sheet !== 'parts') || (!mode && !game.prefs.motion))
    )
      return;
    const elapsed = now - last;
    if (elapsed < (compat || qualitySetting === 0 || (!mode && !pointers.size) ? 30 : 13)) return;
    // Do not queue a second expensive frame while the previous GPU fence is unsignalled.
    if (context && fence) {
      if (context.clientWaitSync(fence, 0, 0) === context.TIMEOUT_EXPIRED && elapsed < 260) return;
      clearFence();
    }
    const dt = Math.min(0.14, elapsed / 1000);
    last = now;
    if (switched || resize) {
      renderSpan = 24;
      lastResolution = now;
      detail = mode === 0 ? 1 : 0.94;
      previous = mode;
    } else if (mode === 1 && elapsed < 600) {
      renderSpan = renderSpan * 0.78 + elapsed * 0.22;
      if (now - lastResolution > 1450) {
        const adjusted = Math.max(
          0.56,
          Math.min(1, detail + (renderSpan > 52 ? -0.18 : renderSpan < 22 ? 0.08 : 0)),
        );
        if (adjusted !== detail) {
          detail = adjusted;
          quality = -1;
        }
        lastResolution = now;
      }
    }
    if (switched || resize || quality === -1) {
      w = cw;
      h = ch;
      quality = qualitySetting;
      const ratio =
        Math.min(
          Math.max(window.devicePixelRatio, quality === 2 && !mode ? 1.125 : 1),
          [0.8, 1.08, 1.64][quality],
          Math.sqrt((mode ? 1690000 : 2460000) / (w * h)),
        ) * detail;
      gl?.setPixelRatio(ratio);
      gl?.setSize(w, h, false);
      compat?.size(w, h);
    }
    if (!mode) {
      flight?.suspend();
      flight?.prepare();
      hangar.update(dt, w, h);
      gl?.render(hangar.scene, hangar.camera);
      compat?.renderShip(hangar);
    } else {
      flight ??= new Flight(game);
      flight.update(dt, w, h);
      gl?.render(flight.scene, flight.camera);
      compat?.fly(flight);
    }
    if (context) fence = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (gl && !canvas.classList.contains('ready')) canvas.classList.add('ready');
  };
  raf = requestAnimationFrame(render);
  const pointers = new Map<number, { x: number; y: number }>();
  let moved = 0;
  const view = () => (game.frame.mode ? flight : hangar);
  const canMove = () => game.tab === 'hangar' && (!game.sheet || game.sheet === 'parts');
  function pick(e: PointerEvent, confirm = false) {
    if (game.frame.mode !== 2) return;
    const box = canvas.getBoundingClientRect();
    if (game.build !== -1) invalidate();
    flight?.pick(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      1 - ((e.clientY - box.top) / box.height) * 2,
      confirm,
    );
  }
  function down(e: PointerEvent) {
    if (!canMove() || e.button > 0) return;
    invalidate();
    if (pointers.size === 0) moved = 0;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('moving');
  }
  function move(e: PointerEvent) {
    if (!canMove()) return;
    const v = pointers.get(e.pointerId);
    if (!v) {
      pick(e);
      return;
    }
    const dx = e.clientX - v.x,
      dy = e.clientY - v.y;
    moved += Math.hypot(dx, dy);
    if (pointers.size > 1) {
      const other = Array.from(pointers.values()).find((p) => p !== v)!;
      const d =
        Math.hypot(v.x - other.x, v.y - other.y) - Math.hypot(e.clientX - other.x, e.clientY - other.y);
      view()?.dolly(d * 3);
    } else if (moved > 3) view()?.rotate(dx, dy);
    invalidate();
    compat?.moved();
    v.x = e.clientX;
    v.y = e.clientY;
  }
  function up(e: PointerEvent) {
    if (e.type === 'pointerup' && moved <= 5 && pointers.has(e.pointerId) && pointers.size === 1)
      pick(e, true);
    pointers.delete(e.pointerId);
    if (!pointers.size) canvas.classList.remove('moving');
  }
  function wheel(e: WheelEvent) {
    if (canMove()) {
      invalidate();
      e.preventDefault();
      view()?.dolly(e.deltaY);
      compat?.moved();
    }
  }
  function reset() {
    if (canMove() && !game.frame.mode) game.reset();
  }
  function lost(e: Event) {
    e.preventDefault();
    canvas.classList.remove('ready');
  }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('dblclick', reset);
  canvas.addEventListener('webglcontextlost', lost);
  return () => {
    clearTimeout(preload);
    cancelAnimationFrame(raf);
    clearFence();
    hangar.dispose();
    flight?.dispose();
    gl?.dispose();
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', up);
    canvas.removeEventListener('wheel', wheel);
    canvas.removeEventListener('dblclick', reset);
    canvas.removeEventListener('webglcontextlost', lost);
  };
}
