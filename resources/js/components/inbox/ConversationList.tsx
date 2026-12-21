import {useEffect, useState, type ReactNode} from 'react';
import {ArrowDown, Inbox, LoaderCircle, MessagesSquare, Pin, Search, SearchX, SlidersHorizontal, UserRound, X} from 'lucide-react';
import {cn} from '@/lib/utils';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover';
import {ScrollArea} from '@/components/ui/scroll-area';
import {Tabs, TabsList, TabsTrigger} from '@/components/ui/tabs';
import {ContactAvatar, StatusDot} from './channel';
import {firstName, formatWaiting, listTime, waitingMinutes, waitingTone} from './format';
import {type Conversation, type Entry, statuses} from './types';

export type ListFilters = {status: string; channel: string; department: string};
export type ListView = 'incoming' | 'mine' | 'all';

const TABS: {id: ListView; label: string; short: string; icon: typeof Inbox}[] = [
    {id: 'incoming', label: 'Входящие', short: 'Входящие', icon: Inbox},
    {id: 'mine', label: 'Мои диалоги', short: 'Мои', icon: UserRound},
    {id: 'all', label: 'Все диалоги', short: 'Все', icon: MessagesSquare},
];
const STATUS_OPTIONS = [{id: 'pending', label: 'В очереди'}, {id: 'open', label: 'В работе'}, {id: 'closed', label: 'Завершённые'}];
const TONES = {calm: 'text-muted-foreground', warn: 'font-medium text-amber-600 dark:text-amber-400', late: 'font-medium text-red-600 dark:text-red-400'};

function useNow(interval: number) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {const timer = window.setInterval(() => setNow(Date.now()), interval); return () => clearInterval(timer);}, [interval]);
    return now;
}

function Chip({active, onClick, children}: {active: boolean; onClick: () => void; children: ReactNode}) {
    return <Button type="button" size="sm" variant={active ? 'default' : 'outline'} aria-pressed={active} onClick={onClick} className="h-8 rounded-full px-3 text-xs">{children}</Button>;
}

function FilterGroup({title, children}: {title: string; children: ReactNode}) {
    return <div className="grid gap-2"><p className="text-muted-foreground text-xs font-medium">{title}</p><div className="flex flex-wrap gap-1.5">{children}</div></div>;
}

function Filters({filters, onChange, channels, departments}: {filters: ListFilters; onChange: (next: ListFilters) => void; channels: Entry[]; departments: Entry[]}) {
    const active = [filters.status, filters.channel, filters.department].filter(Boolean).length;
    const toggle = (key: keyof ListFilters, value: string) => onChange({...filters, [key]: filters[key] === value ? '' : value});
    return <Popover>
        <PopoverTrigger asChild>
            <Button variant="outline" size="icon" className="relative size-9 shrink-0" aria-label={active ? `Фильтры диалогов, выбрано: ${active}` : 'Фильтры диалогов'}>
                <SlidersHorizontal/>{active > 0 && <span className="bg-primary text-primary-foreground absolute -top-1.5 -right-1.5 grid size-4 place-items-center rounded-full text-[10px] leading-none font-semibold">{active}</span>}
            </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="grid w-80 max-w-[calc(100vw-2rem)] gap-4" aria-label="Фильтры диалогов">
            <FilterGroup title="Статус">{STATUS_OPTIONS.map(option => <Chip key={option.id} active={filters.status === option.id} onClick={() => toggle('status', option.id)}>{option.label}</Chip>)}</FilterGroup>
            {channels.length > 0 && <FilterGroup title="Канал">{channels.map(row => <Chip key={row.id} active={filters.channel === String(row.id)} onClick={() => toggle('channel', String(row.id))}>{row.name}</Chip>)}</FilterGroup>}
            {departments.length > 0 && <FilterGroup title="Отдел">{departments.map(row => <Chip key={row.id} active={filters.department === String(row.id)} onClick={() => toggle('department', String(row.id))}>{row.name}</Chip>)}</FilterGroup>}
            <div className="flex justify-end"><Button variant="ghost" size="sm" disabled={!active} onClick={() => onChange({status: '', channel: '', department: ''})}>Сбросить</Button></div>
        </PopoverContent>
    </Popover>;
}

function Row({row, selected, now, onSelect}: {row: Conversation; selected: boolean; now: number; onSelect: () => void}) {
    const waiting = waitingMinutes(row, now), unread = row.unread_count > 0;
    const prefix = row.preview_kind === 'note' ? 'Заметка: ' : row.last_sender === 'operator' ? 'Вы: ' : '';
    const state = row.status === 'open' && row.assigned_user ? firstName(row.assigned_user.name) : statuses[row.status];
    return <Button type="button" variant="ghost" onClick={onSelect} data-conversation-id={row.id} aria-label={`Открыть диалог ${row.contact.name}`} aria-pressed={selected}
        className={cn('h-auto w-full items-start justify-start gap-3 rounded-none border-b px-4 py-3 text-left font-normal whitespace-normal transition-colors', selected ? 'bg-accent' : unread ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/60')}>
        <ContactAvatar name={row.contact.name} seed={row.avatar_seed} kind={row.channel.kind}/>
        <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2"><span className={cn('truncate text-sm', unread ? 'font-semibold' : 'font-medium')}>{row.contact.name}</span><span className="flex shrink-0 flex-col items-end gap-1"><time className="text-muted-foreground text-xs">{row.last_message_at ? listTime(row.last_message_at) : ''}</time>{row.pinned && <Pin aria-label="Диалог закреплён" className="text-primary size-3.5 fill-current"/>}</span></span>
            <span className="mt-0.5 flex items-center justify-between gap-2"><span className={cn('truncate text-sm', unread ? 'text-foreground' : 'text-muted-foreground')}>{prefix}{row.preview || 'Вложение'}</span>
                {unread && <Badge className="min-w-5 justify-center rounded-full px-1.5" aria-label={`Непрочитанных: ${row.unread_count}`}>{row.unread_count}</Badge>}</span>
            <span className="text-muted-foreground mt-1.5 flex items-center gap-1.5 text-xs"><StatusDot status={row.status}/><span className="truncate">{state}</span>
                {waiting !== null && <span className={cn('shrink-0', TONES[waitingTone(waiting)])}>· ждёт {formatWaiting(waiting)}</span>}</span>
        </span>
    </Button>;
}

export function ConversationList({view, onView, search, onSearch, filters, onFilters, counts, channels, departments, rows, loading, error, hasMore, moreBusy, onMore, selected, onSelect, className}: {
    view: ListView; onView: (view: ListView) => void; search: string; onSearch: (value: string) => void;
    filters: ListFilters; onFilters: (filters: ListFilters) => void; counts: {incoming: number; mine: number};
    channels: Entry[]; departments: Entry[]; rows: Conversation[]; loading: boolean; error: string;
    hasMore: boolean; moreBusy: boolean; onMore: () => void; selected: number | null; onSelect: (id: number) => void; className?: string;
}) {
    const now = useNow(30000);
    const chips = [
        filters.status && {key: 'status' as const, label: STATUS_OPTIONS.find(option => option.id === filters.status)?.label ?? filters.status},
        filters.channel && {key: 'channel' as const, label: channels.find(row => String(row.id) === filters.channel)?.name ?? 'Канал'},
        filters.department && {key: 'department' as const, label: departments.find(row => String(row.id) === filters.department)?.name ?? 'Отдел'},
    ].filter(Boolean) as {key: keyof ListFilters; label: string}[];
    const filtered = chips.length > 0 || search.trim() !== '';
    return <section className={cn('bg-card flex w-full shrink-0 flex-col border-r md:w-[360px]', className)} aria-label="Список диалогов">
        <div className="grid gap-3 border-b p-3">
            <div className="flex gap-2">
                <div className="relative min-w-0 flex-1"><Search className="text-muted-foreground absolute top-2.5 left-3 size-4"/>
                    <Input className="pr-8 pl-9" aria-label="Поиск диалогов" placeholder="Имя или телефон" value={search} onChange={e => onSearch(e.target.value)}/>
                    {search && <Button type="button" variant="ghost" size="icon" className="text-muted-foreground absolute top-0.5 right-0.5 size-8" aria-label="Очистить поиск" onClick={() => onSearch('')}><X className="size-4"/></Button>}</div>
                <Filters filters={filters} onChange={onFilters} channels={channels} departments={departments}/>
            </div>
            <Tabs value={view} onValueChange={value => onView(value as ListView)}>
                <TabsList className="h-10 w-full" aria-label="Раздел диалогов">
                    {TABS.map(tab => {
                        const count = tab.id === 'incoming' ? counts.incoming : tab.id === 'mine' ? counts.mine : 0;
                        return <TabsTrigger key={tab.id} value={tab.id} aria-label={tab.label} className="min-w-0 gap-1 px-1.5">
                            <tab.icon className="size-3.5 shrink-0"/>
                            <span className="truncate">{tab.short}</span>
                            {count > 0 && <span className={cn('rounded-full px-1.5 text-xs font-medium', view === tab.id ? 'bg-primary text-primary-foreground' : 'bg-foreground/10')}>{count}</span>}
                        </TabsTrigger>;
                    })}
                </TabsList>
            </Tabs>
            {chips.length > 0 && <div className="flex flex-wrap gap-1.5">{chips.map(chip => <Badge key={chip.key} variant="secondary" className="gap-1 pr-1 font-normal">{chip.label}<Button type="button" variant="ghost" size="icon" className="size-4 rounded-full p-0" aria-label={`Убрать фильтр ${chip.label}`} onClick={() => onFilters({...filters, [chip.key]: ''})}><X className="size-3"/></Button></Badge>)}</div>}
        </div>
        <ScrollArea className="min-h-0 flex-1">
            {loading && !rows.length && <div className="grid place-items-center p-10"><LoaderCircle className="text-muted-foreground animate-spin" aria-label="Загрузка диалогов"/></div>}
            {error && <p role="alert" className="text-destructive p-4 text-sm">{error}</p>}
            {!loading && !rows.length && !error && <div className="px-8 py-12 text-center">
                {filtered ? <SearchX className="text-muted-foreground/50 mx-auto mb-3 size-8"/> : <Inbox className="text-muted-foreground/50 mx-auto mb-3 size-8"/>}
                <p className="text-sm font-medium">{filtered ? 'Ничего не найдено' : 'Диалогов пока нет'}</p>
                <p className="text-muted-foreground mt-2 text-sm">{filtered ? 'Измените запрос или сбросьте фильтры.' : 'Новые обращения появятся здесь сразу после первого сообщения клиента.'}</p>
                {filtered && <Button variant="outline" size="sm" className="mt-4" onClick={() => {onSearch(''); onFilters({status: '', channel: '', department: ''});}}>Сбросить всё</Button>}
            </div>}
            {[...rows].sort((a, b) => Number(b.pinned) - Number(a.pinned)).map(row => <Row key={row.id} row={row} selected={selected === row.id} now={now} onSelect={() => onSelect(row.id)}/>)}
            {hasMore && <div className="p-3"><Button variant="outline" className="w-full" disabled={moreBusy} onClick={onMore}><ArrowDown/>Ещё диалоги</Button></div>}
        </ScrollArea>
    </section>;
}
