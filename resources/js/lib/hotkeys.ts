export type HotkeyAction = 'accept' | 'previous' | 'next' | 'close' | 'transfer';

export const HOTKEY_ACTIONS: {action: HotkeyAction; label: string; hint: string}[] = [
    {action: 'accept', label: 'Принять диалог', hint: 'Принимает выбранный диалог из очереди.'},
    {action: 'previous', label: 'Перейти к диалогу выше по списку', hint: 'Открывает предыдущий диалог в списке.'},
    {action: 'next', label: 'Перейти к диалогу ниже по списку', hint: 'Открывает следующий диалог в списке.'},
    {action: 'close', label: 'Завершить диалог', hint: 'Завершает выбранный диалог, если он ваш.'},
    {action: 'transfer', label: 'Передать диалог', hint: 'Открывает окно передачи диалога коллеге или в отдел.'},
];

// Alt+Shift+letter avoids the browser's own shortcuts (Ctrl+R reloads, Alt+D focuses the address bar).
export const DEFAULT_HOTKEYS: Record<HotkeyAction, string> = {
    accept: 'alt+shift+a', previous: 'alt+up', next: 'alt+down', close: 'alt+shift+d', transfer: 'alt+shift+t',
};

const KEY_NAMES: Record<string, string> = {arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right', ' ': 'space', escape: 'esc'};
const MODIFIERS = ['ctrl', 'alt', 'shift', 'meta'] as const;

/** Normalised combination like «alt+shift+a»; null when only a modifier is pressed. */
export function comboFromEvent(event: KeyboardEvent): string | null {
    const raw = event.key.toLowerCase();
    if (['control', 'alt', 'shift', 'meta', 'dead'].includes(raw)) return null;
    // Letters are read from the physical key, so a Russian keyboard layout does not change the shortcut.
    const key = /^Key[A-Z]$/.test(event.code) ? event.code.slice(3).toLowerCase() : /^Digit\d$/.test(event.code) ? event.code.slice(5) : KEY_NAMES[raw] ?? raw;
    const parts: string[] = MODIFIERS.filter((name) => event[`${name}Key` as 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey']);
    return [...parts, key].join('+');
}

export function hasModifier(combo: string) {
    return combo.split('+').some((part) => part === 'ctrl' || part === 'alt' || part === 'meta');
}

const PRETTY: Record<string, string> = {ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift', meta: 'Win', up: '↑', down: '↓', left: '←', right: '→', space: 'Пробел', esc: 'Esc'};
export function prettyCombo(combo: string) {
    return combo.split('+').map((part) => PRETTY[part] ?? part.toUpperCase()).join(' + ');
}

export const HOTKEY_EVENT = 'aidesk:hotkey';