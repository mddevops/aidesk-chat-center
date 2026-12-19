import {useEffect, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';

/** Renders page-level actions into the application header, next to the breadcrumbs. */
export function HeaderActions({children}: {children: ReactNode}) {
    const [target, setTarget] = useState<HTMLElement | null>(() => document.getElementById('app-header-actions'));
    useEffect(() => {setTarget(document.getElementById('app-header-actions'));}, []);
    return target ? createPortal(children, target) : null;
}