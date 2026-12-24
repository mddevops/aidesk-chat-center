import type {DesktopAnimation, DialogEffect, HoverEffect, MobileAnimation, Position, WidgetConfig} from './types';

/** Gradient presets of the design editor: [from, to]. */
export const GRADIENTS: [string, string][] = [
    ['#2f324a', '#424867'], ['#475069', '#5b6785'], ['#6a4fc0', '#7b8def'], ['#0029b8', '#0a5af0'], ['#0a76d4', '#16a8d8'], ['#1d6a8a', '#7ec4c0'],
    ['#2f4a7a', '#4a8a50'], ['#12a58a', '#2ede7d'], ['#179a1a', '#47c20e'], ['#1d4a4a', '#3a8a7a'], ['#fbc02d', '#fb9a3c'], ['#f2700f', '#d03a3a'],
    ['#cf9f64', '#e3b373'], ['#ff6b6b', '#ff8a65'], ['#ff5a1f', '#ee1a5a'], ['#5a2a2a', '#b01e1a'], ['#b09890', '#8f6860'],
];
export const CLIENT_COLORS = ['#18c139', '#4a5568', '#1e88ff'];
export const POSITIONS: [Position, string][] = [
    ['bottom_left', 'Внизу слева'], ['bottom_center', 'Внизу по центру'], ['bottom_right', 'Внизу справа'],
    ['side_bottom_right', 'Справа внизу'], ['side_center_right', 'Справа по центру'], ['side_bottom_left', 'Слева внизу'], ['side_center_left', 'Слева по центру'],
];
export const FONTS = ['Helvetica', 'Arial', 'Georgia', 'Trebuchet MS', 'Verdana', 'Tahoma'];
export const FONT_STACKS: Record<string, string> = {
    Helvetica: "Helvetica,Arial,sans-serif", Arial: "Arial,system-ui,-apple-system,sans-serif", Georgia: "Georgia,'Times New Roman',serif",
    'Trebuchet MS': "'Trebuchet MS',Arial,sans-serif", Verdana: "Verdana,Geneva,sans-serif", Tahoma: "Tahoma,Geneva,sans-serif",
};
export const ONLINE_GREEN = '#18c139';

const tile = (body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64' fill='none' stroke='%23808080' stroke-opacity='.16' stroke-width='1.5'>${body}</svg>`).replace(/%2523/g, '%23')}")`;
export const PATTERNS: Record<string, string> = {
    p1: tile("<circle cx='8' cy='8' r='2'/><circle cx='40' cy='40' r='2'/>"),
    p2: tile("<path d='M0 32h64M32 0v64'/>"),
    p3: tile("<path d='M-8 56L56 -8M8 72L72 8'/>"),
    p4: tile("<path d='M16 10v12M10 16h12M48 42v12M42 48h12'/>"),
    p5: tile("<circle cx='20' cy='20' r='10'/><circle cx='52' cy='52' r='6'/>"),
    p6: tile("<path d='M0 20q8-10 16 0t16 0 16 0 16 0M0 52q8-10 16 0t16 0 16 0 16 0'/>"),
    p7: tile("<path d='M8 26l10-18 10 18zM40 58l10-18 10 18z'/>"),
    p8: tile("<path d='M16 6l10 10-10 10-10-10zM48 38l10 10-10 10-10-10z'/>"),
    p9: tile("<path d='M20 8l3 8h8l-6 5 2 8-7-5-7 5 2-8-6-5h8zM50 40l2 5h5l-4 3 1 5-4-3-4 3 1-5-4-3h5z'/>"),
    p10: tile("<path d='M12 40c0-14 10-22 24-24 0 14-10 24-24 24zM14 38l16-16'/><path d='M44 60c0-8 5-12 12-13 0 8-5 13-12 13z'/>"),
    p11: tile("<path d='M16 4l12 7v14l-12 7-12-7V11zM48 36l12 7v14l-12 7-12-7V43z'/>"),
    p12: tile("<path d='M0 16l8-8 8 8 8-8 8 8 8-8 8 8 8-8M0 48l8-8 8 8 8-8 8 8 8-8 8 8 8-8'/>"),
    p13: tile("<g fill='%23808080' fill-opacity='.3' stroke='none'><circle cx='8' cy='8' r='1.6'/><circle cx='24' cy='8' r='1.6'/><circle cx='40' cy='8' r='1.6'/><circle cx='56' cy='8' r='1.6'/><circle cx='16' cy='24' r='1.6'/><circle cx='32' cy='24' r='1.6'/><circle cx='48' cy='24' r='1.6'/><circle cx='64' cy='24' r='1.6'/><circle cx='8' cy='40' r='1.6'/><circle cx='24' cy='40' r='1.6'/><circle cx='40' cy='40' r='1.6'/><circle cx='56' cy='40' r='1.6'/><circle cx='16' cy='56' r='1.6'/><circle cx='32' cy='56' r='1.6'/><circle cx='48' cy='56' r='1.6'/><circle cx='0' cy='56' r='1.6'/></g>"),
    p14: tile("<circle cx='32' cy='32' r='6'/><circle cx='32' cy='32' r='14'/><circle cx='32' cy='32' r='22'/>"),
    p15: tile("<path d='M0 16a16 16 0 0 1 32 0a16 16 0 0 1 32 0M-16 32a16 16 0 0 1 32 0a16 16 0 0 1 32 0a16 16 0 0 1 32 0M0 48a16 16 0 0 1 32 0a16 16 0 0 1 32 0M-16 64a16 16 0 0 1 32 0a16 16 0 0 1 32 0a16 16 0 0 1 32 0'/>"),
    p16: tile("<path d='M32 6l18 10v20L32 46 14 36V16zM14 16l18 10 18-10M32 26v20'/>"),
    p17: tile("<path d='M0 32L32 0l32 32-32 32zM32 0v64M0 32h64'/>"),
    p18: tile("<path d='M16 6q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10zM46 38q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10z'/>"),
    p19: tile("<path d='M0 0h16v16H0zM32 0h16v16H32zM16 16h16v16H16zM48 16h16v16H48zM0 32h16v16H0zM32 32h16v16H32zM16 48h16v16H16zM48 48h16v16H48z' fill='%23808080' fill-opacity='.08' stroke='none'/>"),
    p20: tile("<path d='M8 10h20a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H18l-6 5v-5H8a4 4 0 0 1-4-4v-8a4 4 0 0 1 4-4zM38 42h18a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-2v5l-6-5H38a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4z'/>"),
};

export function paint(c: WidgetConfig): string {
    const {mode, from, to} = c.design.color;
    return mode === 'solid' ? from : `linear-gradient(95deg,${from} 20%,${to} 80%)`;
}
export function esc(value: string): string {
    return value.replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch] as string));
}
export function isDark(theme: WidgetConfig['design']['font']['theme'], systemDark: boolean): boolean {
    return theme === 'dark' || (theme === 'auto' && systemDark);
}
export function rootVars(c: WidgetConfig): Record<string, string> {
    const {family, size, weight} = c.design.font;
    return {
        '--aw-paint': paint(c), '--aw-from': c.design.color.from, '--aw-to': c.design.color.mode === 'solid' ? c.design.color.from : c.design.color.to,
        '--aw-client': c.design.client_message, '--aw-font': FONT_STACKS[family] ?? FONT_STACKS.Arial, '--aw-size': size + 'px',
        '--aw-weight': weight.startsWith('bold') ? '700' : '400', '--aw-fstyle': weight.endsWith('italic') ? 'italic' : 'normal',
        '--aw-pattern': PATTERNS[c.design.pattern] ?? 'none',
        '--aw-m-paint': c.design.mobile.use_desktop_color === false ? c.design.mobile.color : paint(c),
    };
}
export function varsToCss(vars: Record<string, string>): string {
    return Object.entries(vars).map(([key, value]) => `${key}:${value}`).join(';');
}

const stroke = (body: string) => `<g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
/** Launcher icons (outline glyphs from Lucide, ISC license, see THIRD_PARTY_NOTICES.md). Keys mirror WidgetConfiguration::ICONS. */
export const ICONS: Record<string, {title: string; body: string}> = {
    chat: {title: 'Облачко', body: '<path fill="#fff" d="M12 3C6.5 3 2 6.6 2 11c0 2.3 1.2 4.4 3.2 5.9L4.5 21l4.3-2.2c1 .2 2.1.4 3.2.4 5.5 0 10-3.6 10-8s-4.5-8.2-10-8.2z"/><circle cx="8" cy="11" r="1.3" fill="var(--aw-to)"/><circle cx="12" cy="11" r="1.3" fill="var(--aw-to)"/><circle cx="16" cy="11" r="1.3" fill="var(--aw-to)"/>'},
    bubble: {title: 'Круглый диалог', body: stroke('<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>')},
    dots: {title: 'Диалог с точками', body: stroke('<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M8 12h.01"/><path d="M12 12h.01"/><path d="M16 12h.01"/>')},
    square: {title: 'Сообщение', body: stroke('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>')},
    double: {title: 'Беседа', body: stroke('<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>')},
    headset: {title: 'Наушники поддержки', body: stroke('<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>')},
    plane: {title: 'Бумажный самолётик', body: stroke('<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>')},
    heart: {title: 'Сердце', body: stroke('<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>')},
    sparkles: {title: 'Искры', body: stroke('<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>')},
    smile: {title: 'Улыбка', body: stroke('<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" x2="9.01" y1="9" y2="9"/><line x1="15" x2="15.01" y1="9" y2="9"/>')},
};
export function iconSvg(key: string | undefined, size: number): string {
    const icon = ICONS[key ?? 'chat'] ?? ICONS.chat;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icon.body}</svg>`;
}

/** Inner HTML of the launcher button, shared by the SDK and the settings preview. All text is escaped. */
export function launcherInner(c: WidgetConfig, online: boolean, shape: 'rect' | 'round'): string {
    if (shape === 'round') return iconSvg(c.design.icon, 30);
    const title = online ? c.design.texts.online_title : c.design.texts.offline_title;
    return `<span class="aw-label-text">${esc(title)}</span><span class="aw-label-ico">${iconSvg(c.design.icon, 22)}</span>`;
}
export const HOVER_OPTIONS: [string, string][] = [['none', 'Без анимации'], ['dialog', 'Всплывающий диалог'], ['shadow', 'Тень'], ['scale', 'Увеличение'], ['fade', 'Выцветание']];
export const IDLE_OPTIONS: [string, string][] = [['none', 'Без анимации'], ['waves', 'Волны'], ['pulse', 'Пульсация'], ['scale', 'Увеличение'], ['wobble', 'Колебание'], ['shake', 'Тряска'], ['jelly', 'Желе'], ['spin', 'Вращение иконки']];
export const RECT_IDLE_OPTIONS: [string, string][] = [['none', 'Без анимации'], ['scale', 'Лёгкое увеличение'], ['pulse', 'Пульсация'], ['shake', 'Вибрация']];
export const DIALOG_OPTIONS: [string, string][] = [['none', 'Без анимации'], ['fade', 'Плавное появление'], ['slide_up', 'Снизу вверх'], ['slide_down', 'Сверху вниз'], ['slide_side', 'Сбоку'], ['zoom', 'Увеличение из точки'], ['bounce', 'Пружина']];

/** Length of one idle cycle in ms; must match the CSS durations below. */
export const IDLE_MS: Record<string, number> = {waves: 1600, pulse: 1400, scale: 1400, wobble: 1400, shake: 900, jelly: 1400, spin: 2400, bounce: 1200};
export const RECT_IDLE_MS: Record<string, number> = {scale: 1400, pulse: 1400, shake: 900};

export const DEFAULT_DESKTOP_ANIMATION: DesktopAnimation = {hover: 'dialog', idle: 'none', rect_idle: 'none', interval_seconds: 0, dialog_animation: 'zoom', dialog_ms: 300};
export const DEFAULT_MOBILE_ANIMATION: MobileAnimation = {idle: 'none', interval_seconds: 0, dialog_animation: 'slide_up', dialog_ms: 300};

export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const shapeOf = (c: WidgetConfig, mobile: boolean): 'rect' | 'round' => mobile ? 'round' : c.design.desktop.shape;

/** What the launcher button does while idle and on hover. Missing groups of older configurations fall back to the defaults. */
export function buttonAnimation(c: WidgetConfig, mobile: boolean) {
    const shape = shapeOf(c, mobile);
    const d = {...DEFAULT_DESKTOP_ANIMATION, ...c.design.desktop.animation};
    const m = {...DEFAULT_MOBILE_ANIMATION, ...c.design.mobile.animation};
    const idle = mobile ? m.idle : shape === 'rect' ? d.rect_idle : d.idle;
    const table = shape === 'rect' ? RECT_IDLE_MS : IDLE_MS;
    return {shape, hover: mobile ? 'none' as HoverEffect : d.hover, idle, interval: Math.max(0, Math.min(60, Number(mobile ? m.interval_seconds : d.interval_seconds) || 0)), ms: table[idle] ?? 0};
}

export function dialogAnimation(c: WidgetConfig, mobile: boolean): {name: DialogEffect; ms: number} {
    const a = mobile ? {...DEFAULT_MOBILE_ANIMATION, ...c.design.mobile.animation} : {...DEFAULT_DESKTOP_ANIMATION, ...c.design.desktop.animation};
    if (!mobile && c.design.desktop.shape === 'rect') return {name: 'none', ms: 0}; // The rectangular window rises out of its bar (aw-rise).
    return {name: a.dialog_animation, ms: Math.max(100, Math.min(2000, Number(a.dialog_ms) || 300))};
}
/** How long the window stays in the DOM after closing so the hide animation can play. */
export function leaveMs(c: WidgetConfig, mobile: boolean): number {
    const a = dialogAnimation(c, mobile);
    return a.name === 'none' || reducedMotion() ? 0 : a.ms;
}
const sideOf = (c: WidgetConfig) => c.design.desktop.position.includes('left') ? 'left' : c.design.desktop.position === 'bottom_center' ? 'center' : 'right';
/** CSS custom properties of the chat window (duration, start transform, origin). */
export function windowVars(c: WidgetConfig, mobile: boolean): Record<string, string> {
    const a = dialogAnimation(c, mobile);
    if (a.name === 'none' && !mobile && c.design.desktop.shape === 'rect') return {};
    const left = mobile ? c.design.mobile.position === 'left' : sideOf(c) === 'left';
    const origin = mobile ? 'center bottom' : `${sideOf(c) === 'center' ? 'center' : left ? 'left' : 'right'} bottom`;
    const from: Record<string, string> = mobile
        ? {fade: 'none', slide_up: 'translateY(100%)', slide_down: 'translateY(-100%)', slide_side: left ? 'translateX(-100%)' : 'translateX(100%)', zoom: 'scale(0.6)'}
        : {fade: 'none', slide_up: 'translateY(32px)', slide_down: 'translateY(-32px)', slide_side: left ? 'translateX(-48px)' : 'translateX(48px)', zoom: 'scale(0.5)'};
    return {'--ms': `${a.ms}ms`, '--from': from[a.name] ?? 'none', '--origin': origin};
}
/** Starts the idle animation of the launcher: endless for interval 0, otherwise one full cycle followed by a pause. Returns a stop function. */
export function startIdle(el: HTMLElement, c: WidgetConfig, mobile: boolean): () => void {
    const a = buttonAnimation(c, mobile);
    if (a.idle === 'none' || !a.ms || reducedMotion()) return () => undefined;
    const cls = (a.shape === 'rect' ? 'aw-ri-' : 'aw-i-') + a.idle;
    if (a.interval <= 0) {el.classList.add(cls); return () => el.classList.remove(cls);}
    let timer = 0;
    el.classList.add('aw-once');
    const cycle = () => {
        el.classList.add(cls);
        timer = window.setTimeout(() => {el.classList.remove(cls); timer = window.setTimeout(cycle, a.interval * 1000);}, a.ms);
    };
    cycle();
    return () => {window.clearTimeout(timer); el.classList.remove(cls, 'aw-once');};
}

/** The mobile launcher is always round. */
export function launcherClass(c: WidgetConfig, mobile: boolean): string {
    const a = buttonAnimation(c, mobile);
    const hover = a.shape === 'round' ? ` aw-h-${a.hover}` : '';
    if (mobile) {
        const m = c.design.mobile;
        return `aw-launch aw-m-round aw-m-${m.position} aw-off-${m.round_offset}${hover}`;
    }
    const d = c.design.desktop;
    return `aw-launch aw-${d.shape} aw-${d.position} aw-off-${d.round_offset}${hover}`;
}
export function windowClass(c: WidgetConfig, mobile: boolean): string {
    const a = dialogAnimation(c, mobile);
    const effect = a.name === 'none' && !mobile && c.design.desktop.shape === 'rect' ? '' : ` aw-dlg aw-dlg-${a.name}`;
    if (mobile) return 'aw-frame aw-mobile' + effect;
    return `aw-frame aw-win-${sideOf(c)}${effect}`;
}
export const STATIC_CSS = `
.aw-root{font-family:var(--aw-font);font-size:var(--aw-size);font-weight:var(--aw-weight);font-style:var(--aw-fstyle);line-height:1.4;color:#1b1f23}
.aw-root *,.aw-root *::before,.aw-root *::after{box-sizing:border-box}
.aw-launch{position:fixed;display:block;margin:0;padding:0;border:0;font:inherit;color:#fff;cursor:pointer;background:var(--aw-paint);z-index:2147483647;transition:transform .15s ease-in-out,opacity .15s ease-in-out,box-shadow .15s ease-in-out;-webkit-tap-highlight-color:transparent}
.aw-launch:focus-visible{outline:3px solid #fff;outline-offset:-6px}
.aw-launch:hover{transform:translateY(-2px)}
.aw-launch.aw-hidden{display:none}
.aw-rect{width:300px;height:40px;bottom:0;border-radius:8px 8px 0 0;box-shadow:0 12px 14px 8px rgba(0,0,0,.17);text-align:left}
.aw-rect.aw-bottom_right{right:40px}.aw-rect.aw-bottom_left{left:40px}.aw-rect.aw-bottom_center{left:50%;margin-left:-150px}
.aw-label-text{position:absolute;left:16px;right:48px;top:0;line-height:40px;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.aw-side_bottom_right,.aw-side_center_right,.aw-side_bottom_left,.aw-side_center_left{width:40px;height:300px;box-shadow:0 12px 14px 8px rgba(0,0,0,.17);text-align:left}
.aw-rect.aw-side_bottom_right,.aw-rect.aw-side_center_right{right:0;bottom:auto;border-radius:8px 0 0 8px}
.aw-rect.aw-side_bottom_left,.aw-rect.aw-side_center_left{left:0;bottom:auto;border-radius:0 8px 8px 0}
.aw-rect.aw-side_bottom_right,.aw-rect.aw-side_bottom_left{bottom:40px}
.aw-rect.aw-side_center_right,.aw-rect.aw-side_center_left{top:50%;margin-top:-150px}
.aw-side_bottom_right .aw-label-text,.aw-side_center_right .aw-label-text,.aw-side_bottom_left .aw-label-text,.aw-side_center_left .aw-label-text{left:0;right:0;top:16px;bottom:16px;width:40px;line-height:40px;writing-mode:vertical-rl;transform:rotate(180deg)}
.aw-round{width:62px;height:62px;border-radius:50%;bottom:20px;display:grid;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.28)}
.aw-round.aw-bottom_right,.aw-round.aw-side_bottom_right,.aw-round.aw-side_center_right{right:20px}
.aw-round.aw-bottom_left,.aw-round.aw-side_bottom_left,.aw-round.aw-side_center_left{left:20px}
.aw-round.aw-bottom_center{left:50%;margin-left:-31px}
.aw-round.aw-off-small{bottom:8px}.aw-round.aw-off-large{bottom:64px}
.aw-label-ico{position:absolute;right:14px;top:9px;display:flex;pointer-events:none}
.aw-side_bottom_right .aw-label-ico,.aw-side_center_right .aw-label-ico,.aw-side_bottom_left .aw-label-ico,.aw-side_center_left .aw-label-ico{display:none}
.aw-m-round{background:var(--aw-m-paint,var(--aw-paint));width:56px;height:56px;bottom:16px;border-radius:50%;display:grid;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.28)}
.aw-m-round.aw-m-right{right:16px}.aw-m-round.aw-m-left{left:16px}
.aw-m-round.aw-off-small{bottom:8px}.aw-m-round.aw-off-large{bottom:64px}
.aw-frame{position:fixed;bottom:0;width:336px;height:min(496px,100dvh);max-height:100dvh;border:0;background:#fff;border-radius:8px 8px 0 0;box-shadow:0 20px 40px 8px rgba(0,0,0,.25);z-index:2147483646;display:none}
.aw-frame.aw-open{display:block;animation:aw-rise .3s cubic-bezier(.39,.24,.21,.99)}
.aw-win-right{right:30px}.aw-win-left{left:30px}.aw-win-center{left:50%;margin-left:-168px}
.aw-frame.aw-mobile{inset:0;width:100%;height:100dvh;max-height:none;border-radius:0}
@keyframes aw-rise{from{transform:translateY(calc(100% - 40px))}to{transform:translateY(0)}}
.aw-launch.aw-h-none:hover,.aw-launch.aw-h-dialog:hover{transform:none}
.aw-launch.aw-h-shadow:hover{transform:none;box-shadow:0 8px 24px rgba(0,0,0,.45)}
.aw-launch.aw-h-scale:hover{transform:scale(1.1)}
.aw-launch.aw-h-fade:hover{transform:none;opacity:.7}
.aw-i-waves{animation:aw-waves 1.6s ease-out infinite}
.aw-i-pulse{animation:aw-pulse 1.4s ease-in-out infinite}
.aw-i-scale{animation:aw-scaleBtn 1.4s ease-in-out infinite}
.aw-i-wobble{animation:aw-wobble 1.4s ease-in-out infinite}
.aw-i-shake{animation:aw-shake .9s ease-in-out infinite}
.aw-i-jelly{animation:aw-jelly 1.4s ease-in-out infinite}
.aw-i-spin svg{animation:aw-spinIcon 2.4s linear infinite;transform-origin:50% 50%}
.aw-i-bounce{animation:aw-bounce 1.2s ease-out infinite}
.aw-ri-scale{animation:aw-rect-scale 1.4s ease-in-out infinite}
.aw-ri-pulse{animation:aw-rect-pulse 1.4s ease-in-out infinite}
.aw-ri-shake{animation:aw-rect-shake .9s ease-in-out infinite}
.aw-rect.aw-bottom_left,.aw-rect.aw-bottom_center,.aw-rect.aw-bottom_right{transform-origin:50% 100%}
.aw-rect.aw-side_bottom_right,.aw-rect.aw-side_center_right{transform-origin:100% 50%}
.aw-rect.aw-side_bottom_left,.aw-rect.aw-side_center_left{transform-origin:0 50%}
.aw-launch.aw-once,.aw-launch.aw-once svg{animation-iteration-count:1}
@keyframes aw-waves{0%{box-shadow:0 0 0 0 rgba(61,175,204,.55)}100%{box-shadow:0 0 0 22px rgba(61,175,204,0)}}
@keyframes aw-pulse{0%,40%,100%{transform:scale(1);box-shadow:0 0 0 0 rgba(61,175,204,0)}12%{transform:scale(1.16);box-shadow:0 0 0 8px rgba(61,175,204,.28)}24%{transform:scale(1.02);box-shadow:0 0 0 0 rgba(61,175,204,0)}32%{transform:scale(1.1);box-shadow:0 0 0 6px rgba(61,175,204,.2)}}
@keyframes aw-scaleBtn{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
@keyframes aw-wobble{0%,100%{transform:rotate(0deg)}25%{transform:rotate(-10deg)}75%{transform:rotate(10deg)}}
@keyframes aw-shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-5px)}40%,80%{transform:translateX(5px)}}
@keyframes aw-jelly{0%,100%{transform:scale(1,1)}30%{transform:scale(1.15,.85)}50%{transform:scale(.9,1.1)}70%{transform:scale(1.05,.95)}}
@keyframes aw-spinIcon{from{transform:perspective(160px) rotateY(0deg)}to{transform:perspective(160px) rotateY(360deg)}}
@keyframes aw-bounce{0%,100%{transform:translateY(0)}35%{transform:translateY(-14px)}60%{transform:translateY(0)}78%{transform:translateY(-5px)}}
@keyframes aw-rect-scale{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}
@keyframes aw-rect-pulse{0%,40%,100%{transform:scale(1);box-shadow:0 12px 14px 8px rgba(0,0,0,.17),0 0 0 0 rgba(61,175,204,0)}12%{transform:scale(1.03);box-shadow:0 12px 14px 8px rgba(0,0,0,.17),0 0 0 8px rgba(61,175,204,.28)}24%{transform:scale(1.01);box-shadow:0 12px 14px 8px rgba(0,0,0,.17),0 0 0 0 rgba(61,175,204,0)}32%{transform:scale(1.02);box-shadow:0 12px 14px 8px rgba(0,0,0,.17),0 0 0 6px rgba(61,175,204,.2)}}
@keyframes aw-rect-shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-3px)}40%,80%{transform:translateX(3px)}}
.aw-frame.aw-open.aw-dlg{animation:aw-dialog-in var(--ms,300ms) cubic-bezier(.22,1,.36,1) both;transform-origin:var(--origin,center bottom)}
.aw-frame.aw-open.aw-dlg.aw-dlg-bounce{animation:aw-dialog-bounce var(--ms,300ms) ease-out both}
.aw-frame.aw-open.aw-dlg.aw-leave{animation:aw-dialog-out var(--ms,300ms) ease-in both;pointer-events:none}
.aw-frame.aw-open.aw-dlg.aw-dlg-none{animation:none}
@keyframes aw-dialog-in{from{opacity:0;transform:var(--from,none)}to{opacity:1;transform:none}}
@keyframes aw-dialog-out{from{opacity:1;transform:none}to{opacity:0;transform:var(--from,none)}}
@keyframes aw-dialog-bounce{0%{opacity:0;transform:scale(.3)}55%{opacity:1;transform:scale(1.08)}78%{transform:scale(.97)}100%{opacity:1;transform:scale(1)}}
@media(prefers-reduced-motion:reduce){.aw-frame.aw-open,.aw-frame.aw-open.aw-dlg,.aw-frame.aw-open.aw-dlg.aw-leave{animation:none!important}.aw-launch,.aw-launch svg{animation:none!important;transition:none}}
.aw-bubble{position:fixed;z-index:2147483645;max-width:260px;padding:12px 16px;border-radius:14px 14px 0 14px;background:#fff;color:#1b1f23;box-shadow:0 8px 24px rgba(0,0,0,.22);font:15px/1.4 var(--aw-font);cursor:pointer;white-space:pre-wrap;overflow-wrap:anywhere}
.aw-win{position:relative;display:flex;flex-direction:column;width:100%;height:100%;background:#fff;color:#1b1f23;overflow:hidden;border-radius:8px 8px 0 0}
.aw-win.aw-dark{background:#1d2027;color:#e8eaed}
.aw-win.aw-flat{border-radius:0}
.aw-head{position:relative;flex:none;height:70px;padding:16px 44px 0 16px;background:var(--aw-paint);color:#fff;border-radius:8px 8px 0 0;overflow:hidden}
.aw-head-title{font-size:15px;line-height:18px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.aw-head.aw-has-agent{padding-top:12px}
.aw-agent{display:flex;align-items:center;gap:10px;min-width:0}
.aw-agent-ph{position:relative;flex:none;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.22);color:#fff;display:grid;place-items:center;font-size:18px;font-weight:700}
.aw-agent-ph img,.aw-avatar img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}
.aw-dot{position:absolute;right:-1px;bottom:-1px;width:12px;height:12px;border-radius:50%;background:#22c55e;border:2px solid #fff;box-sizing:border-box}
.aw-dot-off{background:#9aa0a6}
.aw-agent-text{min-width:0;display:flex;flex-direction:column}
.aw-agent-text b{font-size:15px;line-height:19px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.aw-agent-text small{font-size:13px;line-height:16px;opacity:.75;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.aw-head-sub{margin-top:4px;font-size:13px;line-height:15px;opacity:.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.aw-x{position:absolute;top:10px;right:8px;z-index:2;width:28px;height:28px;border:0;border-radius:50%;background:transparent;color:#fff;font-size:22px;line-height:1;cursor:pointer;opacity:.85}
.aw-x:hover,.aw-x:focus-visible{opacity:1;background:rgba(255,255,255,.18)}
.aw-head.aw-drag{cursor:move;user-select:none;-webkit-user-select:none;touch-action:none}
.aw-body{position:relative;flex:1;min-height:0;overflow-y:auto;padding:12px 16px 0;background-image:var(--aw-pattern);background-size:64px 64px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:rgba(90,98,108,.28) transparent}
.aw-body::-webkit-scrollbar,.aw-composer textarea::-webkit-scrollbar{width:5px}
.aw-body::-webkit-scrollbar-track,.aw-composer textarea::-webkit-scrollbar-track{background:transparent}
.aw-body::-webkit-scrollbar-thumb,.aw-composer textarea::-webkit-scrollbar-thumb{background:rgba(90,98,108,.28);border-radius:99px}
.aw-body::-webkit-scrollbar-thumb:hover,.aw-composer textarea::-webkit-scrollbar-thumb:hover{background:rgba(90,98,108,.42)}
.aw-dark .aw-body,.aw-dark .aw-composer textarea{scrollbar-color:rgba(255,255,255,.22) transparent}
.aw-dark .aw-body::-webkit-scrollbar-thumb,.aw-dark .aw-composer textarea::-webkit-scrollbar-thumb{background:rgba(255,255,255,.22)}
.aw-row{display:flex;align-items:flex-end;gap:8px;margin:0 0 10px}
.aw-row.aw-me{justify-content:flex-end}
.aw-avatar{flex:none;width:28px;height:28px;border-radius:50%;background:var(--aw-paint);color:#fff;display:grid;place-items:center;font-size:12px;font-weight:700}
.aw-bubble-msg{max-width:78%;padding:9px 13px;border-radius:16px 16px 16px 4px;background:#f1f0f0;color:#1b1f23;white-space:pre-wrap;overflow-wrap:anywhere;font-size:var(--aw-size);line-height:1.35}
.aw-dark .aw-bubble-msg{background:#2b2f39;color:#e8eaed}
.aw-me .aw-bubble-msg{border-radius:16px 16px 4px 16px;background:var(--aw-client);color:#fff}
.aw-car{display:flex;align-items:center;gap:10px;min-width:220px;max-width:280px;padding:8px;overflow:hidden;border-radius:12px;background:#fff;color:#1b1f23;text-decoration:none;box-shadow:0 1px 2px rgba(15,23,20,.08)}
.aw-me .aw-car{background:#fff;color:#1b1f23}
.aw-dark .aw-car,.aw-dark .aw-me .aw-car{background:#1d2027;color:#e8eaed}
.aw-car img{display:block;flex:none;width:104px;height:70px;border-radius:8px;object-fit:contain;object-position:center;background:#f3f4f6}
.aw-dark .aw-car img{background:#15181e}
.aw-car-text{min-width:0;display:flex;flex-direction:column;gap:4px}
.aw-car b{display:block;font-size:14px;line-height:1.3;font-weight:600}
.aw-car em{display:block;font-style:normal;font-size:13px;line-height:1.3;font-weight:700}
.aw-bubble-msg.aw-has-car,.aw-me .aw-bubble-msg.aw-has-car{max-width:86%;padding:6px;background:#fff;color:#1b1f23;box-shadow:0 1px 2px rgba(15,23,20,.08)}
.aw-dark .aw-bubble-msg.aw-has-car,.aw-dark .aw-me .aw-bubble-msg.aw-has-car{background:#2b2f39;color:#e8eaed}
.aw-has-car .aw-car{width:100%;min-width:0;max-width:none;box-shadow:none;background:#f6f7f8}
.aw-dark .aw-has-car .aw-car{background:#23272f}
.aw-has-car .aw-car-caption{padding:8px 8px 2px;white-space:pre-wrap}
.aw-has-car .aw-meta{padding:2px 8px 4px}
.aw-meta{display:block;margin-top:3px;font-size:11px;opacity:.7}
.aw-sys{margin:0 0 10px;text-align:center;font-size:13px;color:#6a737d}
.aw-dark .aw-sys{color:#9aa0a6}
.aw-quick{padding:0 0 12px;text-align:right}
.aw-quick button{display:inline-flex;align-items:center;margin:0 0 6px 6px;padding:6px 16px;min-height:34px;border:0;border-radius:40px;background:#fff;color:var(--aw-client);font:500 15px/22px var(--aw-font);cursor:pointer;box-shadow:0 2px 4px -1px rgba(0,0,0,.06),0 4px 6px -1px rgba(0,0,0,.1),inset 0 0 0 1px var(--aw-client);transition:background-color .2s ease-in-out,color .2s ease-in-out}
.aw-quick button:hover{background:var(--aw-client);color:#fff}
.aw-dark .aw-quick button{background:transparent}
.aw-card{position:relative;margin:0 0 12px;padding:16px 16px 14px;border-radius:0 0 12px 12px;border-top:3px solid var(--aw-client);background:#fff;color:#1b1f23;box-shadow:0 4px 18px rgba(0,0,0,.14)}
.aw-dark .aw-card{background:#262a33;color:#e8eaed}
.aw-card h3{margin:0 24px 8px 0;font-size:16px;line-height:1.3}
.aw-card p{margin:0 0 12px}
.aw-card-x{position:absolute;top:8px;right:8px;width:26px;height:26px;border:0;border-radius:50%;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer;opacity:.6}
.aw-field{position:relative;display:block;margin:0 0 14px}
.aw-field input,.aw-field select,.aw-field textarea{width:100%;padding:16px 0 5px;border:0;border-bottom:1px solid #c9ced3;border-radius:0;background:transparent;color:inherit;font:inherit;outline:0}
.aw-field input:focus,.aw-field select:focus,.aw-field textarea:focus{border-bottom-color:var(--aw-client);box-shadow:0 1px 0 var(--aw-client)}
.aw-field span{position:absolute;left:0;top:0;font-size:12px;color:#6a737d;pointer-events:none}
.aw-field input{position:relative;z-index:1}
.aw-field em.aw-mask{position:absolute;left:0;right:0;top:16px;z-index:0;font:inherit;font-style:normal;line-height:normal;color:#9aa0a6;white-space:pre;pointer-events:none}
.aw-field em.aw-mask i{font-style:normal;visibility:hidden}
.aw-btn{display:block;width:100%;padding:10px 16px;border:0;border-radius:6px;background:var(--aw-client);color:#fff;font:600 15px/1.2 var(--aw-font);cursor:pointer}
.aw-btn:disabled{opacity:.5;cursor:default}
.aw-check{display:flex;align-items:flex-start;gap:8px;margin:0 0 10px;font-size:12px;line-height:1.45;color:#4a5159}
.aw-dark .aw-check{color:#b4b9c0}
.aw-check input{margin:2px 0 0;accent-color:var(--aw-client)}
.aw-check a{color:var(--aw-client)}
.aw-scale{display:flex;gap:10px;margin:0 0 14px}
.aw-scale button{width:40px;height:40px;border:1px solid #d4d8dd;border-radius:50%;background:#fff;color:#6a737d;font-size:20px;cursor:pointer;display:grid;place-items:center}
.aw-scale button[aria-pressed=true]{border-color:var(--aw-client);color:var(--aw-client);box-shadow:inset 0 0 0 1px var(--aw-client)}
.aw-error{margin:0 0 8px;font-size:12px;color:#c4301f}
.aw-dark .aw-error{color:#ff9d92}
.aw-composer{position:relative;flex:none;display:flex;flex-direction:column;min-height:110px;border-top:1px solid #e6e8eb;background:#fff;z-index:4}
.aw-dark .aw-composer{background:#1d2027;border-top-color:#333844}
.aw-composer textarea{display:block;width:100%;min-height:56px;max-height:128px;padding:12px 16px 4px;border:0;resize:none;outline:0;background:transparent;color:inherit;font:inherit;font-size:var(--aw-size);line-height:20px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(90,98,108,.28) transparent}
.aw-draft{position:relative;padding:8px 36px 8px 10px;border-bottom:1px solid #e6e8eb}
.aw-dark .aw-draft{border-bottom-color:#333844}
.aw-draft-form{margin:0 0 12px;border:1px solid #e6e8eb;border-radius:12px}
.aw-draft .aw-car{max-width:none;box-shadow:none;padding:0;background:transparent}
.aw-draft button{position:absolute;top:8px;right:8px;width:24px;height:24px;border:0;border-radius:50%;background:transparent;color:inherit;font-size:18px;line-height:1;cursor:pointer;opacity:.6}
.aw-composer-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 10px 8px 8px}
.aw-send{position:static;flex:none;width:34px;height:34px;border:0;border-radius:50%;background:#f1f0f0;color:#fff;cursor:pointer;display:grid;place-items:center;transition:background-color .2s}
.aw-send.aw-ready{background:var(--aw-client)}
.aw-send:disabled{cursor:default}
.aw-tools{position:static;display:flex;align-items:center;gap:4px;font-size:12px}
.aw-tools button{display:grid;place-items:center;width:30px;height:30px;border:0;border-radius:50%;background:transparent;color:#8a9199;cursor:pointer}
.aw-tools button:hover,.aw-tools button[aria-expanded=true]{background:rgba(128,128,128,.14)}
.aw-emoji{position:absolute;left:6px;bottom:48px;z-index:5;display:grid;grid-template-columns:repeat(5,36px);gap:2px;padding:6px;border:1px solid #e6e8eb;border-radius:10px;background:#fff;box-shadow:0 8px 24px rgba(0,0,0,.2)}
.aw-dark .aw-emoji{background:#262a33;border-color:#333844}
.aw-emoji button{display:grid;place-items:center;width:36px;height:36px;border:0;border-radius:8px;background:transparent;font-size:22px;line-height:1;cursor:pointer}
.aw-emoji button:hover,.aw-emoji button:focus-visible{background:rgba(128,128,128,.18);outline:0}
.aw-pending{position:absolute;left:44px;bottom:12px;right:60px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:12px;color:#6a737d}
.aw-sending{opacity:.6}
.aw-bad{box-shadow:0 0 0 1px #d92d20}
.aw-fail{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:4px 12px;margin:2px 0 8px;font-size:12px;line-height:16px;color:#d92d20}
.aw-dark .aw-fail{color:#ff7b72}
.aw-fail button{display:inline-flex;align-items:center;gap:4px;padding:0;border:0;background:none;color:inherit;font:600 12px var(--aw-font);cursor:pointer;text-decoration:none}
.aw-fail button:hover:not(:disabled){text-decoration:underline}
.aw-fail button:disabled{opacity:.5;cursor:default}
.aw-retry{position:absolute;right:13px;bottom:10px;padding:5px 10px;border:1px solid var(--aw-client);border-radius:14px;background:#fff;color:var(--aw-client);font:600 12px var(--aw-font);cursor:pointer}
.aw-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.aw-note{margin:0 0 10px;font-size:12px;color:#6a737d;text-align:center}
.aw-foot{flex:none;padding:6px;text-align:center}
.aw-foot button{border:0;background:none;color:inherit;opacity:.55;font-size:11px;cursor:pointer}
.aw-stage-frame{position:absolute;bottom:0}
`;
