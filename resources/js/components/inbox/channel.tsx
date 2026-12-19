import {Globe, MessageCircle, type LucideIcon} from 'lucide-react';
import {cn} from '@/lib/utils';
import {VisitorAvatar} from '@/components/VisitorAvatar';
import {initials} from './types';

type Meta = {label: string; className: string; icon?: LucideIcon; glyph?: string};

/** Visual identity of a conversation source. New integrations (Avito, Auto.ru, …) only add a row here. */
const META: Record<string, Meta> = {
    website: {label: 'Чат на сайте', className: 'bg-sky-500 text-white', icon: Globe},
    avito: {label: 'Авито', className: 'bg-emerald-500 text-white', glyph: 'A'},
    autoru: {label: 'Авто.ру', className: 'bg-red-500 text-white', glyph: 'A'},
};

export const channelMeta = (kind: string): Meta => META[kind] ?? {label: 'Канал', className: 'bg-muted-foreground text-background', icon: MessageCircle};

export function ChannelBadge({kind, className}: {kind: string; className?: string}) {
    const meta = channelMeta(kind), Icon = meta.icon;
    return <span title={meta.label} className={cn('inline-grid size-4 shrink-0 place-items-center rounded-full text-[10px] leading-none font-bold ring-2 ring-card', meta.className, className)}>{Icon ? <Icon className="size-2.5"/> : meta.glyph}</span>;
}

/** Emoji avatar (stable per visitor, see lib/avatar.ts) with the channel badge in the corner. Without a seed falls back to initials. */
export function ContactAvatar({name, seed, kind, size = 'md', className}: {name: string; seed?: string; kind?: string; size?: 'sm' | 'md' | 'lg'; className?: string}) {
    const box = size === 'lg' ? 'size-16 text-xl' : size === 'sm' ? 'size-8 text-xs' : 'size-10 text-sm';
    return <span className={cn('relative inline-block shrink-0', className)}>
        {seed ? <VisitorAvatar seed={seed} size={size}/> : <span className={cn('bg-primary/10 text-primary grid place-items-center rounded-full font-semibold', box)}>{initials(name)}</span>}
        {kind && <ChannelBadge kind={kind} className="absolute -right-0.5 -bottom-0.5"/>}
    </span>;
}
const DOTS = {pending: 'bg-amber-500', open: 'bg-emerald-500', closed: 'bg-muted-foreground/50'};
export function StatusDot({status, className}: {status: keyof typeof DOTS; className?: string}) {
    return <span aria-hidden="true" className={cn('inline-block size-2 shrink-0 rounded-full', DOTS[status], className)}/>;
}