import {useSyncExternalStore} from 'react';
import {DEFAULT_HOTKEYS, type HotkeyAction} from '@/lib/hotkeys';
import type {SoundId} from '@/lib/sounds';
import {CHAT_WALLPAPERS} from '@/lib/chat-wallpapers';

/** Per-device application preferences (the theme, sounds, shortcuts). Stored in this browser only. */
export type Preferences = {
    theme: 'light' | 'dark' | 'system';
    browserNotifications: boolean;
    sounds: {enabled: boolean; newConversation: SoundId; message: SoundId; visitor: SoundId};
    hotkeys: Record<HotkeyAction, string>;
    chatWallpaper: string;
};

const KEY = 'aidesk-preferences-v1';
const THEME_KEY = 'aidesk-theme';

export const DEFAULT_PREFERENCES: Preferences = {
    theme: 'system',
    browserNotifications: false,
    sounds: {enabled: true, newConversation: 'default', message: 'pop', visitor: 'off'},
    hotkeys: DEFAULT_HOTKEYS,
    chatWallpaper: 'doodles',
};

function merge(raw: unknown): Preferences {
    const value = (raw && typeof raw === 'object' ? raw : {}) as Partial<Preferences>;
    return {
        theme: value.theme === 'light' || value.theme === 'dark' ? value.theme : DEFAULT_PREFERENCES.theme,
        browserNotifications: typeof value.browserNotifications === 'boolean' ? value.browserNotifications : DEFAULT_PREFERENCES.browserNotifications,
        sounds: {...DEFAULT_PREFERENCES.sounds, ...(value.sounds ?? {})},
        hotkeys: {...DEFAULT_PREFERENCES.hotkeys, ...(value.hotkeys ?? {})},
        chatWallpaper: CHAT_WALLPAPERS.some(item => item.id === value.chatWallpaper) ? value.chatWallpaper as string : DEFAULT_PREFERENCES.chatWallpaper,
    };
}

function read(): Preferences {
    try {
        const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
        const stored = merge(raw);
        // The header toggle and the «Тема» setting share one storage key with the inline boot script.
        const theme = localStorage.getItem(THEME_KEY);
        if (theme === 'light' || theme === 'dark') stored.theme = theme; else if (theme === null) stored.theme = 'system';
        return stored;
    } catch {
        return DEFAULT_PREFERENCES;
    }
}

let snapshot: Preferences | null = null;
const listeners = new Set<() => void>();
const current = () => (snapshot ??= typeof window === 'undefined' ? DEFAULT_PREFERENCES : read());

export function applyTheme(theme: Preferences['theme']) {
    const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
}

export function getPreferences() {
    return current();
}

export function updatePreferences(patch: Partial<Preferences> | ((value: Preferences) => Preferences)) {
    const previous = current();
    snapshot = typeof patch === 'function' ? patch(previous) : {...previous, ...patch};
    try {
        localStorage.setItem(KEY, JSON.stringify(snapshot));
        if (snapshot.theme === 'system') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, snapshot.theme);
    } catch { /* Storage may be unavailable; the choice then lasts for this tab. */ }
    if (snapshot.theme !== previous.theme) applyTheme(snapshot.theme);
    listeners.forEach((listener) => listener());
}

if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
        if (event.key === KEY || event.key === THEME_KEY) {
            snapshot = read();
            applyTheme(snapshot.theme);
            listeners.forEach((listener) => listener());
        }
    });
}

export function usePreferences() {
    return useSyncExternalStore((listener) => {listeners.add(listener); return () => listeners.delete(listener);}, current, () => DEFAULT_PREFERENCES);
}