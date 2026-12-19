import { usePage } from '@inertiajs/react';

export function useCurrentUrl() {
    const path = usePage().url.split('?')[0];
    return {
        isCurrentUrl: (href: string) => path === href,
        isCurrentOrParentUrl: (href: string) => path === href || path.startsWith(`${href}/`),
    };
}
