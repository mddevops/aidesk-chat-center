import {Link2, Megaphone, MousePointerClick} from 'lucide-react';
import {cn} from '@/lib/utils';

type Source = {key: string; paid: boolean; label: string};

/** Letter chips instead of brand logos: no third-party artwork, readable in light and dark themes. */
const CHIPS: Record<string, {glyph?: string; className: string}> = {
    direct: {className: 'bg-muted text-muted-foreground'},
    yandex: {glyph: 'Я', className: 'bg-red-500 text-white'},
    google: {glyph: 'G', className: 'bg-blue-500 text-white'},
    telegram: {glyph: 'T', className: 'bg-sky-500 text-white'},
    max: {glyph: 'M', className: 'bg-violet-500 text-white'},
    vk: {glyph: 'VK', className: 'bg-blue-600 text-white'},
    avito: {glyph: 'A', className: 'bg-emerald-500 text-white'},
    referral: {className: 'bg-amber-500/15 text-amber-700 dark:text-amber-400'},
    other: {className: 'bg-muted text-muted-foreground'},
};

export function SourceChip({source, className}: {source: Source; className?: string}) {
    const chip = CHIPS[source.key] ?? CHIPS.other;
    return <span title={source.paid ? `Платный клик · ${source.label}` : source.label} className={cn('relative inline-grid size-6 shrink-0 place-items-center rounded-md text-[11px] leading-none font-bold', chip.className, className)}>
        {chip.glyph ?? (source.key === 'direct' ? <MousePointerClick className="size-3.5"/> : <Link2 className="size-3.5"/>)}
        {source.paid && <Megaphone aria-hidden="true" className="bg-card text-foreground ring-card absolute -right-1 -bottom-1 size-3 rounded-full p-px ring-1"/>}
    </span>;
}

export function SourceLabel({source}: {source: Source}) {
    return <span className="inline-flex min-w-0 items-center gap-2"><SourceChip source={source}/><span className="truncate text-sm">{source.paid ? <>Платный клик · {source.label}</> : source.label}</span></span>;
}