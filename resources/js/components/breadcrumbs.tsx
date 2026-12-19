import { Link } from '@inertiajs/react';
import { Fragment } from 'react';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';

export type Crumb = { title: string; href: string };

export function Breadcrumbs({ breadcrumbs }: { breadcrumbs: Crumb[] }) {
    if (!breadcrumbs.length) return null;
    return (
        <Breadcrumb>
            <BreadcrumbList>
                {breadcrumbs.map((item, index) => {
                    const last = index === breadcrumbs.length - 1;
                    return (
                        <Fragment key={item.href + item.title}>
                            <BreadcrumbItem>
                                {last ? <BreadcrumbPage>{item.title}</BreadcrumbPage> : <BreadcrumbLink asChild><Link href={item.href}>{item.title}</Link></BreadcrumbLink>}
                            </BreadcrumbItem>
                            {!last && <BreadcrumbSeparator />}
                        </Fragment>
                    );
                })}
            </BreadcrumbList>
        </Breadcrumb>
    );
}
