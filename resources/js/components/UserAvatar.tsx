import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {cn} from '@/lib/utils';

const SIZES = {xs: 'size-6 text-[10px]', sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-16 text-xl'};
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase() || '?';

/** Staff member: the uploaded or preset photo, otherwise initials on a colour derived from the user id. */
export function UserAvatar({user, size = 'md', online, className}: {user: {id: number; name?: string; avatar_url?: string | null}; size?: keyof typeof SIZES; online?: boolean; className?: string}) {
    return <span className={cn('relative inline-block shrink-0', className)}>
        <Avatar className={SIZES[size]}>
            {user.avatar_url && <AvatarImage src={user.avatar_url} alt="" />}
            <AvatarFallback aria-hidden="true" style={{background: `hsl(${(user.id * 47) % 360} 55% 88%)`, color: `hsl(${(user.id * 47) % 360} 45% 28%)`}} className="font-semibold select-none">{initials(user.name ?? '')}</AvatarFallback>
        </Avatar>
        {online !== undefined && <span aria-hidden="true" className={cn('ring-card absolute right-0 bottom-0 size-2.5 rounded-full ring-2', online ? 'bg-emerald-500' : 'bg-muted-foreground/40')} />}
    </span>;
}