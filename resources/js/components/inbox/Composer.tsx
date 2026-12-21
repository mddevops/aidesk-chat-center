import {useEffect, useRef, useState, type KeyboardEvent, type ReactNode} from 'react';
import {ArrowUp, ChevronDown, LoaderCircle, Settings2, Smile} from 'lucide-react';
import {cn} from '@/lib/utils';
import {Button} from '@/components/ui/button';
import {ScrollArea} from '@/components/ui/scroll-area';
import {Textarea} from '@/components/ui/textarea';
import {EMOJI} from '@/widgets/emoji';
import {QuickReplySettings, useQuickReplies, type QuickButton} from './personal-quick-replies';

const GROUP_KEY = 'aidesk-quick-group';

/** Horizontal strip: the mouse wheel scrolls sideways while the pointer is over it. */
function HScroll({children, className, label}: {children: ReactNode; className?: string; label: string}) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = ref.current; if (!el) return;
        const wheel = (event: WheelEvent) => {
            if (el.scrollWidth <= el.clientWidth) return;
            const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
            const max = el.scrollWidth - el.clientWidth;
            if ((delta < 0 && el.scrollLeft <= 0) || (delta > 0 && el.scrollLeft >= max)) return;
            event.preventDefault(); el.scrollLeft += delta;
        };
        el.addEventListener('wheel', wheel, {passive: false});
        return () => el.removeEventListener('wheel', wheel);
    }, []);
    return <ScrollArea orientation="horizontal" hideScrollbar viewportRef={ref} viewportClassName="overscroll-x-contain" className={className}><div role="group" aria-label={label} className="flex w-max items-center gap-1.5">{children}</div></ScrollArea>;
}

function useDismiss(open: boolean, close: () => void) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const down = (event: PointerEvent) => {if (ref.current && !ref.current.contains(event.target as Node)) close();};
        const key = (event: globalThis.KeyboardEvent) => {if (event.key === 'Escape') close();};
        document.addEventListener('pointerdown', down); document.addEventListener('keydown', key);
        return () => {document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key);};
    }, [open, close]);
    return ref;
}

export function Composer({value, onChange, onKeyDown, label, placeholder, maxLength, disabled, sending, canSend, submitLabel, note, onTooLong}: {
    value: string; onChange: (value: string) => void; onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void; label: string; placeholder: string; maxLength: number;
    disabled: boolean; sending: boolean; canSend: boolean; submitLabel: string; note: boolean; onTooLong: () => void;
}) {
    const quick = useQuickReplies();
    const input = useRef<HTMLTextAreaElement>(null);
    const [settings, setSettings] = useState(false);
    const [menu, setMenu] = useState(false);
    const [emoji, setEmoji] = useState(false);
    const [activeId, setActiveId] = useState<number | 'all'>(() => {const saved = localStorage.getItem(GROUP_KEY); return saved && saved !== 'all' ? Number(saved) : 'all';});
    const {groups} = quick;
    const active = groups.find(g => g.id === activeId) ?? null;
    const visible: QuickButton[] = active ? active.buttons : groups.flatMap(g => g.buttons);
    const menuRef = useDismiss(menu, () => setMenu(false));
    const emojiRef = useDismiss(emoji, () => setEmoji(false));
    useEffect(() => {if (quick.loaded && activeId !== 'all' && !active) setActiveId('all');}, [quick.loaded, activeId, active]);
    const choose = (id: number | 'all') => {setActiveId(id); try {localStorage.setItem(GROUP_KEY, String(id));} catch { /* Not persisted in private mode. */}};

    function insert(text: string, atCaret = false) {
        const el = input.current;
        const start = atCaret && el ? el.selectionStart : value.length, end = atCaret && el ? el.selectionEnd : value.length;
        const glue = !atCaret && value && !value.endsWith('\n') ? '\n' : '';
        const next = value.slice(0, start) + glue + text + value.slice(end);
        if (next.length > maxLength) {onTooLong(); return;}
        onChange(next);
        const caret = start + glue.length + text.length;
        requestAnimationFrame(() => {el?.focus(); el?.setSelectionRange(caret, caret);});
    }

    return <div className="relative">
        <div className={cn('rounded-2xl border shadow-sm transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30', note ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/30' : 'bg-background')}>
            <Textarea ref={input} aria-label={label} rows={2} maxLength={maxLength} disabled={disabled} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} onKeyDown={onKeyDown}
                className="field-sizing-content block max-h-44 min-h-[56px] w-full resize-none rounded-t-2xl rounded-b-none border-0 bg-transparent px-4 pt-3.5 pb-1 shadow-none focus-visible:ring-0 dark:bg-transparent"/>
            <div className="flex items-center gap-2 px-2 pt-1 pb-2">
                <div className="flex shrink-0 items-center gap-1">
                    <Button type="button" variant="ghost" size="icon" aria-label="Настроить быстрые ответы" title="Настроить быстрые ответы" disabled={disabled} onClick={() => setSettings(true)} className="text-muted-foreground size-8 rounded-full"><Settings2 className="size-4"/></Button>
                    <div ref={menuRef} className="relative">
                        <Button type="button" variant="ghost" size="sm" aria-label="Шаблоны быстрых ответов" aria-expanded={menu} aria-haspopup="dialog" disabled={disabled} onClick={() => {setMenu(!menu); setEmoji(false);}} className="text-muted-foreground h-8 max-w-32 gap-1 rounded-full px-2.5 text-xs"><span className="truncate">{active ? active.name : 'Шаблоны'}</span><ChevronDown className={cn('size-3.5 shrink-0 transition-transform', menu && 'rotate-180')}/></Button>
                        {menu && <div role="dialog" aria-label="Шаблоны быстрых ответов" className="bg-popover text-popover-foreground absolute bottom-full left-0 z-30 mb-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border shadow-lg">
                            <ScrollArea viewportClassName="max-h-64"><div className="p-1.5">
                                {visible.length === 0 && <p className="text-muted-foreground p-3 text-sm">{groups.length ? 'В группе нет кнопок.' : 'Шаблонов пока нет.'} <Button type="button" variant="link" className="h-auto p-0" onClick={() => {setMenu(false); setSettings(true);}}>Настроить</Button></p>}
                                {visible.map(b => <Button key={b.id} type="button" variant="ghost" className="h-auto w-full flex-col items-start gap-0 rounded-lg px-3 py-2 text-left font-normal whitespace-normal" onClick={() => {insert(b.body); setMenu(false);}}><span className="block w-full truncate text-sm font-medium">{b.title}</span><span className="text-muted-foreground line-clamp-2 text-xs break-words">{b.body}</span></Button>)}
                            </div></ScrollArea>
                            <div className="bg-muted/40 border-t px-2 py-2"><p className="text-muted-foreground mb-1.5 px-1 text-[11px]">Группы</p>
                                <HScroll label="Группы быстрых ответов">
                                    <Button type="button" size="sm" variant={activeId === 'all' ? 'default' : 'outline'} aria-pressed={activeId === 'all'} onClick={() => choose('all')} className="h-7 shrink-0 rounded-full px-3 text-xs">Все</Button>
                                    {groups.map(g => <Button key={g.id} type="button" size="sm" variant={activeId === g.id ? 'default' : 'outline'} aria-pressed={activeId === g.id} onClick={() => choose(g.id)} className="h-7 shrink-0 rounded-full px-3 text-xs">{g.shared ? `${g.name} · общие` : g.name}</Button>)}
                                </HScroll>
                            </div>
                        </div>}
                    </div>
                </div>
                <HScroll label="Быстрые ответы" className="min-w-0 flex-1 py-0.5">
                    {quick.error && <span role="alert" className="text-destructive text-xs whitespace-nowrap">{quick.error}</span>}
                    {visible.map(b => <Button key={b.id} type="button" variant="outline" size="sm" title={b.body} disabled={disabled} onClick={() => insert(b.body)} className="h-8 shrink-0 rounded-full px-3 text-xs">{b.title}</Button>)}
                    {quick.loaded && !quick.error && visible.length === 0 && <Button type="button" variant="ghost" size="sm" onClick={() => setSettings(true)} className="text-muted-foreground h-8 shrink-0 px-2 text-xs">Быстрых ответов нет — создать</Button>}
                </HScroll>
                <div className="flex shrink-0 items-center gap-1">
                    <div ref={emojiRef} className="relative">
                        <Button type="button" variant="ghost" size="icon" aria-label="Эмодзи" aria-expanded={emoji} aria-haspopup="dialog" disabled={disabled} onClick={() => {setEmoji(!emoji); setMenu(false);}} className="text-muted-foreground size-8 rounded-full"><Smile className="size-[18px]"/></Button>
                        {emoji && <div role="dialog" aria-label="Эмодзи" className="bg-popover absolute right-0 bottom-full z-30 mb-2 grid w-max grid-cols-5 gap-1 rounded-xl border p-2 shadow-lg">{EMOJI.map(item => <Button key={item} type="button" variant="ghost" aria-label={item} className="size-9 rounded-lg p-0 text-xl" onClick={() => {insert(item, true); setEmoji(false);}}>{item}</Button>)}</div>}
                    </div>
                    <Button type="submit" size="icon" aria-label={submitLabel} title={submitLabel} disabled={!canSend} className="size-9 rounded-full">{sending ? <LoaderCircle className="size-4 animate-spin"/> : <ArrowUp className="size-[18px]"/>}</Button>
                </div>
            </div>
        </div>
        <QuickReplySettings open={settings} onOpenChange={setSettings} quick={quick}/>
    </div>;
}
