import {useEffect} from 'react';
import {X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {CHAT_WALLPAPERS, wallpaperBaseStyle, wallpaperPatternStyle} from '@/lib/chat-wallpapers';
import {updatePreferences, usePreferences} from '@/lib/preferences';
import {cn} from '@/lib/utils';

/** Bottom sheet for live wallpaper preview. No dimming overlay, so the conversation stays visible. */
export function WallpaperPicker({open, onClose}: {open: boolean; onClose: () => void}) {
    const preferences = usePreferences();
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {if (event.key === 'Escape') onClose();};
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);
    if (!open) return null;
    return <div role="dialog" aria-modal="false" aria-label="Фон переписки" className="absolute inset-x-0 bottom-0 z-30 rounded-t-2xl border-t bg-card p-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_-10px_28px_rgba(15,23,20,.12)]">
        <div className="mb-3 flex items-center justify-between gap-3">
            <div>
                <p className="text-sm font-medium">Фон переписки</p>
                <p className="text-muted-foreground text-xs">Нажмите фон — переписка сразу покажет выбранный узор.</p>
            </div>
            <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Закрыть выбор фона" onClick={onClose}><X className="size-4"/></Button>
        </div>
        <div role="radiogroup" aria-label="Фон переписки" className="grid max-h-[42vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-5">
            {CHAT_WALLPAPERS.map(wallpaper => {
                const active = preferences.chatWallpaper === wallpaper.id;
                return <button key={wallpaper.id} type="button" role="radio" aria-checked={active} aria-label={wallpaper.name} onClick={() => updatePreferences({chatWallpaper: wallpaper.id})} className={cn('rounded-2xl border p-1.5 text-left transition-colors', active ? 'border-primary ring-primary/30 ring-2' : 'hover:border-foreground/20')}>
                    <span className="relative flex h-20 flex-col justify-end gap-1 overflow-hidden rounded-xl p-1.5" style={wallpaperBaseStyle(wallpaper)}>
                        <span aria-hidden className="pointer-events-none absolute inset-0" style={wallpaperPatternStyle(wallpaper, Math.round(wallpaper.patternSize / 2))}/>
                        <span className="relative z-10 max-w-[85%] self-start rounded-xl rounded-bl-sm px-2 py-0.5 text-[10px] shadow-sm" style={{background: wallpaper.incoming.background, color: wallpaper.incoming.color}}>Привет</span>
                        <span className="relative z-10 max-w-[85%] self-end rounded-xl rounded-br-sm px-2 py-0.5 text-[10px] shadow-sm" style={{background: wallpaper.outgoing.background, color: wallpaper.outgoing.color}}>Ответ</span>
                    </span>
                    <span className="mt-1 block truncate text-xs">{wallpaper.name}</span>
                </button>;
            })}
        </div>
    </div>;
}
