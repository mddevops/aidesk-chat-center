import { Link, router } from '@inertiajs/react';
import { LogOut, Monitor, Moon, Settings2, Sun, UserRound } from 'lucide-react';
import { AvailabilityIcon, AvailabilityItems, useAvailability } from '@/components/inbox/Availability';
import { UserAvatar } from '@/components/UserAvatar';
import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger } from '@/components/ui/dropdown-menu';
import { useIsMobile } from '@/hooks/use-mobile';
import { updatePreferences, usePreferences, type Preferences } from '@/lib/preferences';
import { cn } from '@/lib/utils';

const THEMES: { value: Preferences['theme']; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Светлая', icon: Sun },
    { value: 'dark', label: 'Тёмная', icon: Moon },
    { value: 'system', label: 'Системная', icon: Monitor },
];

function StatusSubmenu() {
    const { option } = useAvailability();
    const isMobile = useIsMobile();
    if (isMobile) {
        return (
            <>
                <DropdownMenuLabel className="text-muted-foreground flex items-center gap-2 text-xs font-normal">
                    <AvailabilityIcon option={option} />
                    Статус
                </DropdownMenuLabel>
                <AvailabilityItems />
            </>
        );
    }
    return (
        <DropdownMenuSub>
            <DropdownMenuSubTrigger className="gap-2" aria-label={`Статус: ${option.label}`}>
                <AvailabilityIcon option={option} />
                <span className="flex-1">Статус</span>
                <span className="text-muted-foreground text-xs">{option.label}</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-52" sideOffset={6}>
                <AvailabilityItems />
            </DropdownMenuSubContent>
        </DropdownMenuSub>
    );
}

function ThemeSwitch() {
    const preferences = usePreferences();
    return (
        <div className="px-2 py-1.5">
            <p className="text-muted-foreground mb-1.5 text-xs">Тема</p>
            <div role="radiogroup" aria-label="Тема" className="bg-muted grid grid-cols-3 gap-0.5 rounded-lg p-0.5">
                {THEMES.map(({ value, label, icon: Icon }) => {
                    const active = preferences.theme === value;
                    return (
                        <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            aria-label={label}
                            title={label}
                            className={cn('flex h-8 items-center justify-center rounded-md transition-colors', active ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
                            onPointerDown={(event) => event.preventDefault()}
                            onClick={() => updatePreferences({ theme: value })}
                        >
                            <Icon className="size-4" />
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export function UserMenuContent({ user, operator, platform = false, onNavigate }: { user: { id: number; name: string; email: string; avatar_url?: string | null }; operator: boolean; platform?: boolean; onNavigate?: () => void }) {
    return (
        <>
            <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <UserAvatar user={user} size="sm" />
                    <span className="grid min-w-0 flex-1 leading-tight">
                        <span className="truncate font-medium">{user.name}</span>
                        <span className="text-muted-foreground truncate text-xs">{user.email}</span>
                    </span>
                </div>
            </DropdownMenuLabel>
            {operator && (
                <>
                    <DropdownMenuSeparator />
                    <StatusSubmenu />
                </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
                {!platform && <>
                    <DropdownMenuItem asChild>
                        <Link href="/settings/profile" className="cursor-pointer" onClick={onNavigate}><UserRound />Мой профиль</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                        <Link href="/settings/app" className="cursor-pointer" onClick={onNavigate}><Settings2 />Настройки приложения</Link>
                    </DropdownMenuItem>
                </>}
            </DropdownMenuGroup>
            <ThemeSwitch />
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => { onNavigate?.(); router.post('/logout'); }}>
                <LogOut />
                Выйти
            </DropdownMenuItem>
        </>
    );
}
