import type { PageProps as InertiaPageProps } from '@inertiajs/core';
export interface SharedProps extends InertiaPageProps {
    auth: { user: {id: number; name: string; email: string; role: string; avatar_url?: string | null} | null; permissions: string[] };
    flash: {success?: string};
    sidebarOpen?: boolean;
}
