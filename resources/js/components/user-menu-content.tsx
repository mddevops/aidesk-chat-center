import { Link, router } from '@inertiajs/react';
import { LogOut, Moon, Settings2, Sun, UserRound } from 'lucide-react';
import { AvailabilityItems } from '@/components/inbox/Availability';
import { UserAvatar } from '@/components/UserAvatar';
import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { updatePreferences, usePreferences } from '@/lib/preferences';

export function UserMenuContent({ user, operator, platform = false, onNavigate }: { user: { id: number; name: string; email: string; avatar_url?: string | null }; operator: boolean; platform?: boolean; onNavigate?: () => void }) {
    const preferences = usePreferences();
    const dark = preferences.theme === 'dark' || (preferences.theme === 'system' && document.documentElement.classList.contains('dark'));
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
                    <DropdownMenuLabel className="text-muted-foreground text-xs font-normal">Ваш статус</DropdownMenuLabel>
                    <AvailabilityItems />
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
                <DropdownMenuItem onClick={() => updatePreferences({ theme: dark ? 'light' : 'dark' })}>
                    {dark ? <Sun /> : <Moon />}
                    {dark ? 'Включить светлую тему' : 'Включить тёмную тему'}
                </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => { onNavigate?.(); router.post('/logout'); }}>
                <LogOut />
                Выйти
            </DropdownMenuItem>
        </>
    );
}