import {cn} from '@/lib/utils';
import {visitorIdentity} from '@/lib/avatar';

const SIZES = {xs: 'size-6 text-xs', sm: 'size-8 text-base', md: 'size-10 text-xl', lg: 'size-16 text-3xl'};

/** Emoji-on-gradient avatar derived from a stable seed; optional green presence dot. */
export function VisitorAvatar({seed, size = 'md', online, className}: {seed: string; size?: keyof typeof SIZES; online?: boolean; className?: string}) {
    const identity = visitorIdentity(seed);
    return <span className={cn('relative inline-block shrink-0', className)}>
        <span aria-hidden="true" style={{background: identity.background}} className={cn('grid place-items-center rounded-full leading-none select-none', SIZES[size])}><span style={{fontFamily: '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'}}>{identity.emoji}</span></span>
        {online !== undefined && <span aria-hidden="true" className={cn('ring-card absolute right-0 bottom-0 size-2.5 rounded-full ring-2', online ? 'bg-emerald-500' : 'bg-muted-foreground/40')}/>}
    </span>;
}