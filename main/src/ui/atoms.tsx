import type { ReactNode, ButtonHTMLAttributes } from 'react';
import {
  Atom,
  Box,
  Boxes,
  Cpu,
  Fan,
  HeartPulse,
  Layers,
  Radar,
  Shield,
  Snowflake,
  Wrench,
  X,
} from 'lucide-react';
import { fmt } from '@/game/catalog';
import type { GameClient } from '@/game/client';

export type GameProps = { g: GameClient };
export function Delta({ size = 24 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 28 28" fill="currentColor">
      <path d="m14 1.7 12.4 22.5-10.1-4.5L14 8.6l-2.3 11.1-10.1 4.5L14 1.7Z" />
      <path d="m14 14.5 1.7 7.1-1.7 5.1-1.7-5.1Z" />
    </svg>
  );
}
export function OrbitIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M5.2 16.3a9.1 9.1 0 0 1 15-9.1M8 20.9a9.1 9.1 0 0 0 15-8.7" />
      <path d="M7.1 11.7C3.1 15 1.05 18.3 2.02 20.06c1.25 2.3 7.63 1.17 14.3-2.52 6.67-3.7 11.02-8.55 9.73-10.9-.74-1.37-3.34-1.57-6.79-.68" />
      <circle cx="25" cy="6.8" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
export function TechIcon({ size = 24 }: { size?: number }) {
  return <Atom size={size} strokeWidth={1.8} />;
}
export function Wing() {
  return (
    <span aria-hidden="true" className="wings">
      <i />
      <i />
      <i />
    </span>
  );
}
export function ArrowMark() {
  return (
    <svg aria-hidden="true" width="28" height="26" viewBox="0 0 28 26" fill="currentColor">
      <path d="m1 3 7.2 10L1 23h6.4l7.3-10L7.4 3H1Z" />
      <path d="m12 3 7.3 10L12 23h6.4l7.3-10-7.3-10H12Z" />
    </svg>
  );
}
export function Credit() {
  return (
    <svg aria-hidden="true" viewBox="0 0 26 26" className="asset-icon credit" fill="none">
      <path d="m13 1.4 10 5.7v11.7l-10 5.8-10-5.8V7.1z" fill="#d17816" stroke="#ffc34b" strokeWidth="1.4" />
      <path d="M13 1.4v11.8l-10 5.6V7.1Z" fill="#ffdb66" />
      <path d="m13 1.4 10 5.7v11.7l-10-5.6Z" fill="#ffb82e" />
      <path d="m13 4 7.8 4.6v8.8L13 22l-7.8-4.6V8.6z" fill="#9c5c15" />
      <path
        fill="#ffdc6a"
        d="m13 6 5.8 3.35-2.45 1.43L13 8.86l-3.55 2.05v4.18L13 17.14l3.35-1.92 2.45 1.43L13 20l-6-3.5v-7z"
      />
    </svg>
  );
}
export function Crystal() {
  return (
    <svg aria-hidden="true" viewBox="0 0 26 26" className="asset-icon crystal">
      <path fill="#40c9fc" d="m14.6 1 7 8-3.45 10.8L10 25l-5.8-8L7 6z" />
      <path fill="#afefff" d="m14.6 1-1.2 7.2L7 6zM7 6l6.4 2.2L4.2 17z" />
      <path fill="#118dda" d="M13.4 8.2 21.6 9l-11.6 16z" />
      <path fill="#84eaff" d="m13.4 8.2 1.2-7.2 7 8z" />
      <path fill="#77daff" d="M4.2 17 10 25l1.76-8.77z" />
      <path fill="#1162af" d="m21.6 9-3.45 10.8L10 25z" />
    </svg>
  );
}
export function Money({ credits, ore, full = false }: { credits: number; ore: number; full?: boolean }) {
  return (
    <span className={full ? 'money resources' : 'money'}>
      <span title="星币 · 用于改装、研发和建设" aria-label={`星币 ${credits}`}>
        <Credit />
        {fmt(credits)}
      </span>
      <span title="晶矿 · 由采矿区产出" aria-label={`晶矿 ${ore}`}>
        <Crystal />
        {fmt(ore)}
      </span>
    </span>
  );
}
export function Stock({ g }: GameProps) {
  return <Money credits={g.profile.credits} ore={g.profile.ore} full />;
}
export const partIcons = [Boxes, Fan, HeartPulse, Radar, Shield, Snowflake, Box, Cpu, Fan];
export function GearIcon({ slot, size = 21 }: { slot: number; size?: number }) {
  const Icon = partIcons[slot] || Layers;
  return <Icon size={size} strokeWidth={1.7} />;
}
export function ToolIcon() {
  return <Wrench size={21} strokeWidth={2} />;
}
export function Close({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="close" aria-label="关闭" onClick={onClick}>
      <X size={22} />
    </button>
  );
}
export function Key({ children }: { children: ReactNode }) {
  return <kbd>{children}</kbd>;
}
export function ActionButton({
  children,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...props} className={`cut primary ${className}`}>
      <span>{children}</span>
      <ArrowMark />
    </button>
  );
}
export function SectionTitle({ name, sub }: { name: string; sub: string }) {
  return (
    <div className="section-title">
      <Wing />
      <h2>{name}</h2>
      <small>{sub}</small>
    </div>
  );
}
