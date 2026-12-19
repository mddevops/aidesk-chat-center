import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { SidebarProvider } from '@/components/ui/sidebar';
import type { SharedProps } from '@/lib/types';

export function AppShell({ children }: { children: ReactNode }) {
    const { sidebarOpen } = usePage<SharedProps>().props;
    return <SidebarProvider defaultOpen={sidebarOpen ?? true} className="h-svh overflow-hidden">{children}</SidebarProvider>;
}
