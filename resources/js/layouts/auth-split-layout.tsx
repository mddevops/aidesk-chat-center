import { Link } from '@inertiajs/react';
import { AppLogo } from '@/components/AppLogo';
import type { ReactNode } from 'react';

export function AuthSplitLayout({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
    return (
        <div className="grid min-h-svh lg:grid-cols-2">
            <div className="flex flex-col gap-4 p-6 md:p-10">
                <Link href="/" className="flex w-fit items-center gap-2.5 leading-tight">
                    <AppLogo />
                    <span className="grid"><span className="font-semibold">Dealershtab</span><span className="text-muted-foreground text-xs">Чат</span></span>
                </Link>
                <div className="flex flex-1 items-center justify-center">
                    <div className="w-full max-w-xs space-y-6">
                        <div className="flex flex-col items-start gap-2 text-left sm:items-center sm:text-center">
                            <h1 className="text-xl font-medium">{title}</h1>
                            {description ? <p className="text-muted-foreground text-sm text-balance">{description}</p> : null}
                        </div>
                        {children}
                    </div>
                </div>
            </div>
            <div className="relative hidden overflow-hidden bg-[#f0eef8] lg:block dark:bg-[#1b1429]" aria-hidden="true">
                <img src="/images/auth/login-light.webp" alt="" className="absolute inset-0 size-full object-cover object-center dark:hidden" />
                <img src="/images/auth/login-dark.webp" alt="" className="absolute inset-0 hidden size-full object-cover object-center dark:block" />
            </div>
        </div>
    );
}
