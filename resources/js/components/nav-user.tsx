import { usePage } from '@inertiajs/react';
import { ChevronsUpDown } from 'lucide-react';
import { useAvailability } from '@/components/inbox/Availability';
import { UserAvatar } from '@/components/UserAvatar';
import { UserMenuContent } from '@/components/user-menu-content';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { useIsMobile } from '@/hooks/use-mobile';
import type { SharedProps } from '@/lib/types';
import { cn } from '@/lib/utils';

export function NavUser() {
    const { auth } = usePage<SharedProps>().props;
    const { state, setOpenMobile } = useSidebar();
    const isMobile = useIsMobile();
    const user = auth.user;
    const operator = auth.permissions.includes('chat.reply');
    const { option } = useAvailability();
    if (!user) return null;

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground" aria-label="Меню аккаунта">
                            <span className="relative shrink-0">
                                <UserAvatar user={user} size="sm" />
                                {operator && <span aria-hidden="true" className={cn('ring-sidebar absolute right-0 bottom-0 size-2.5 rounded-full ring-2', option.dot)} />}
                            </span>
                            <span className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                                <span className="truncate font-medium">{user.name}</span>
                                <span className="text-muted-foreground truncate text-xs">{operator ? option.label : user.email}</span>
                            </span>
                            <ChevronsUpDown className="ml-auto size-4" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-(--radix-dropdown-menu-trigger-width) min-w-60 rounded-lg" side={isMobile ? 'bottom' : state === 'collapsed' ? 'right' : 'top'} align="end" sideOffset={4}>
                        <UserMenuContent user={user} operator={operator} onNavigate={() => setOpenMobile(false)} />
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}