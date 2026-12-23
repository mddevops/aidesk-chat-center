import { Head, usePage } from '@inertiajs/react';
import { Keyboard, Settings2, Volume2, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { SelectField } from '@/components/Field';
import { PageHeader, Section } from '@/components/settings/kit';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { settingsLayout } from '@/layouts/settings-layout';
import { comboFromEvent, DEFAULT_HOTKEYS, HOTKEY_ACTIONS, hasModifier, prettyCombo, type HotkeyAction } from '@/lib/hotkeys';
import { DEFAULT_PREFERENCES, updatePreferences, usePreferences, type Preferences } from '@/lib/preferences';
import type { SharedProps } from '@/lib/types';
import { CHAT_WALLPAPERS, wallpaperBaseStyle, wallpaperPatternStyle } from '@/lib/chat-wallpapers';
import { playSound, SOUND_OPTIONS, type SoundId } from '@/lib/sounds';
import { cn } from '@/lib/utils';

const SOUND_EVENTS: { key: 'newConversation' | 'message' | 'visitor'; label: string; hint: string }[] = [
    { key: 'newConversation', label: 'Звук при новом обращении', hint: 'Проигрывается, когда приходит сообщение в диалог, которого ещё нет в вашем списке.' },
    { key: 'message', label: 'Звук при новом сообщении клиента', hint: 'Для диалогов из вашего списка, в том числе открытого сейчас.' },
    { key: 'visitor', label: 'Звук при заходе посетителя на сайт', hint: 'Срабатывает на странице «Посетители», когда на сайте появляется новый посетитель.' },
];

export default function AppSettings() {
    const permissions = usePage<SharedProps>().props.auth.permissions;
    const preferences = usePreferences();
    const [tab, setTab] = useState(() => (['general', 'sounds', 'hotkeys'].includes(window.location.hash.slice(1)) ? window.location.hash.slice(1) : 'general'));
    const go = (value: string) => { setTab(value); window.history.replaceState(null, '', `#${value}`); };
    return (
        <>
            <Head title="Настройки приложения" />
            <ScrollArea className="min-h-0 flex-1">
                <div className="mx-auto w-full max-w-3xl space-y-6 p-5 sm:p-8">
                    <PageHeader icon={Settings2} eyebrow={permissions.includes('directory.manage') || permissions.includes('chat.manage') ? 'Мои' : 'Управление'} title="Настройки приложения" description="Личные настройки хранятся в этом браузере и не влияют на коллег. На другом компьютере их нужно задать заново." />
                    <Tabs value={tab} onValueChange={go} className="gap-6">
                        <TabsList className="h-10">
                            <TabsTrigger value="general" className="px-4"><Settings2 />Общие</TabsTrigger>
                            <TabsTrigger value="sounds" className="px-4"><Volume2 />Звуки</TabsTrigger>
                            <TabsTrigger value="hotkeys" className="px-4"><Keyboard />Горячие клавиши</TabsTrigger>
                        </TabsList>
                        <TabsContent value="general"><General preferences={preferences} /></TabsContent>
                        <TabsContent value="sounds"><Sounds preferences={preferences} /></TabsContent>
                        <TabsContent value="hotkeys"><Hotkeys preferences={preferences} /></TabsContent>
                    </Tabs>
                </div>
            </ScrollArea>
        </>
    );
}

AppSettings.layout = settingsLayout('Настройки приложения');

function Row({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1 basis-64"><p className="text-sm font-medium">{title}</p><p className="text-muted-foreground mt-1 text-sm leading-5">{hint}</p></div>
            <div className="shrink-0">{children}</div>
        </div>
    );
}

function General({ preferences }: { preferences: Preferences }) {
    const supported = typeof Notification !== 'undefined';
    const [permission, setPermission] = useState(supported ? Notification.permission : 'denied');
    async function toggleNotifications(next: boolean) {
        if (next && supported && Notification.permission === 'default') setPermission(await Notification.requestPermission());
        updatePreferences({ browserNotifications: next });
    }
    return (
        <Section title="Общие" description="Внешний вид и уведомления на этом устройстве.">
            <div className="divide-y">
                <Row title="Тема" hint="«Как в системе» следует настройке вашей операционной системы.">
                    <div className="w-48"><SelectField label="Тема" value={preferences.theme} onValueChange={(value) => updatePreferences({ theme: value as Preferences['theme'] })} options={[{ value: 'light', label: 'Светлая' }, { value: 'dark', label: 'Тёмная' }, { value: 'system', label: 'Как в системе' }]} /></div>
                </Row>
                <div className="py-4">
                    <p className="text-sm font-medium">Фон переписки</p>
                    <p className="text-muted-foreground mt-1 text-sm leading-5">Личный фон диалога: градиент, узор и цвета входящих и исходящих сообщений. Настройка хранится в этом браузере.</p>
                    <div role="radiogroup" aria-label="Фон переписки" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                        {CHAT_WALLPAPERS.map((wallpaper) => {
                            const active = preferences.chatWallpaper === wallpaper.id;
                            return (
                                <button key={wallpaper.id} type="button" role="radio" aria-checked={active} aria-label={wallpaper.name} onClick={() => updatePreferences({ chatWallpaper: wallpaper.id })} className={cn('rounded-2xl border p-2 text-left transition-colors', active ? 'border-primary ring-primary/30 ring-2' : 'hover:border-foreground/20')}>
                                    <span className="relative flex h-28 flex-col justify-end gap-1.5 overflow-hidden rounded-xl p-2" style={wallpaperBaseStyle(wallpaper)}>
                                        <span aria-hidden className="pointer-events-none absolute inset-0" style={wallpaperPatternStyle(wallpaper, Math.round(wallpaper.patternSize / 2))}/>
                                        <span className="relative z-10 max-w-[85%] self-start rounded-xl rounded-bl-sm px-2 py-1 text-[10px] shadow-sm" style={{ background: wallpaper.incoming.background, color: wallpaper.incoming.color }}>Привет</span>
                                        <span className="relative z-10 max-w-[85%] self-end rounded-xl rounded-br-sm px-2 py-1 text-[10px] shadow-sm" style={{ background: wallpaper.outgoing.background, color: wallpaper.outgoing.color }}>Ответ</span>
                                    </span>
                                    <span className="mt-1.5 block truncate text-xs">{wallpaper.name}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
                <Row title="Браузерные уведомления" hint={!supported ? 'Этот браузер не поддерживает уведомления.' : permission === 'denied' ? 'Уведомления запрещены в настройках браузера для этого сайта. Разрешите их в адресной строке и включите переключатель снова.' : 'Каждый сотрудник включает уведомления сам. Браузер спросит разрешение при первом включении. Уведомление появляется, когда вкладка в фоне, и не содержит имени и текста сообщения.'}>
                    <Switch aria-label="Браузерные уведомления" checked={preferences.browserNotifications && permission === 'granted'} disabled={!supported || permission === 'denied'} onCheckedChange={(value) => void toggleNotifications(value)} />
                </Row>
            </div>
        </Section>
    );
}

function Sounds({ preferences }: { preferences: Preferences }) {
    const sounds = preferences.sounds;
    const set = (patch: Partial<Preferences['sounds']>) => updatePreferences({ sounds: { ...sounds, ...patch } });
    return (
        <Section title="Звуки" description="Звуки воспроизводятся, пока открыта вкладка с приложением. Браузер может не проигрывать их, пока вы не нажмёте на страницу.">
            <div className="divide-y">
                <Row title="Включить звуковые уведомления" hint="Общий переключатель для всех звуков ниже."><Switch aria-label="Включить звуковые уведомления" checked={sounds.enabled} onCheckedChange={(value) => set({ enabled: value })} /></Row>
                {SOUND_EVENTS.map((event) => (
                    <Row key={event.key} title={event.label} hint={event.hint}>
                        <div className="flex items-end gap-2">
                            <div className="w-44"><SelectField label={event.label} disabled={!sounds.enabled} value={sounds[event.key]} onValueChange={(next) => set({ [event.key]: next as SoundId })} options={SOUND_OPTIONS} /></div>
                            <Button type="button" variant="outline" disabled={!sounds.enabled || sounds[event.key] === 'off'} onClick={() => playSound(sounds[event.key])}>Прослушать</Button>
                        </div>
                    </Row>
                ))}
            </div>
        </Section>
    );
}

function Hotkeys({ preferences }: { preferences: Preferences }) {
    const set = (action: HotkeyAction, combo: string) => updatePreferences({ hotkeys: { ...preferences.hotkeys, [action]: combo } });
    return (
        <Section title="Горячие клавиши" description="Работают на странице «Диалоги». Нажмите на поле и введите новое сочетание. В сочетании нужна клавиша Ctrl, Alt или Win." actions={<Button variant="ghost" size="sm" onClick={() => updatePreferences({ hotkeys: DEFAULT_PREFERENCES.hotkeys })}>Сбросить все</Button>}>
            <div className="divide-y">
                {HOTKEY_ACTIONS.map((item) => (
                    <Row key={item.action} title={item.label} hint={item.hint}>
                        <HotkeyField label={item.label} value={preferences.hotkeys[item.action]} taken={Object.entries(preferences.hotkeys).filter(([key]) => key !== item.action).map(([, combo]) => combo)} onChange={(combo) => set(item.action, combo)} onReset={() => set(item.action, DEFAULT_HOTKEYS[item.action])} isDefault={preferences.hotkeys[item.action] === DEFAULT_HOTKEYS[item.action]} />
                    </Row>
                ))}
            </div>
        </Section>
    );
}

function HotkeyField({ label, value, taken, onChange, onReset, isDefault }: { label: string; value: string; taken: string[]; onChange: (combo: string) => void; onReset: () => void; isDefault: boolean }) {
    const [capturing, setCapturing] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        if (!capturing) return;
        const listener = (event: KeyboardEvent) => {
            event.preventDefault();
            event.stopPropagation();
            if (event.key === 'Escape') { setCapturing(false); setError(''); return; }
            const combo = comboFromEvent(event);
            if (!combo) return;
            if (!hasModifier(combo)) { setError('Добавьте Ctrl, Alt или Win'); return; }
            if (taken.includes(combo)) { setError('Это сочетание уже занято'); return; }
            setError(''); setCapturing(false); onChange(combo);
        };
        window.addEventListener('keydown', listener, true);
        return () => window.removeEventListener('keydown', listener, true);
    }, [capturing, taken, onChange]);
    return (
        <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-1">
                <Button type="button" variant="outline" aria-label={`${label}: ${prettyCombo(value)}. Изменить сочетание`} onClick={() => { setCapturing((current) => !current); setError(''); }} onBlur={() => { setCapturing(false); setError(''); }} className={cn('min-w-44 font-normal', capturing && 'border-primary text-muted-foreground')}>
                    {capturing ? 'Нажмите сочетание…' : <kbd className="font-sans">{prettyCombo(value)}</kbd>}
                </Button>
                {!isDefault && <Button type="button" variant="ghost" size="icon" aria-label={`Сбросить: ${label}`} onClick={onReset}><X /></Button>}
            </div>
            {error && <p role="alert" className="text-destructive text-xs">{error}</p>}
        </div>
    );
}