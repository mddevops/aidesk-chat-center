import {useCallback, useEffect, useRef, useState, type RefObject} from 'react';
import {buttonAnimation, dialogAnimation, launcherClass, leaveMs, startIdle} from '@/widgets/theme';
import type {WidgetConfig} from '@/widgets/types';

/** Runs the idle animation of a preview launcher exactly like the SDK does on a site, restarting whenever the settings change. */
export function useIdle(ref: RefObject<HTMLButtonElement | null>, config: WidgetConfig, mobile: boolean, hidden: boolean) {
    const key = JSON.stringify([buttonAnimation(config, mobile), launcherClass(config, mobile)]);
    useEffect(() => {
        if (!ref.current || hidden) return;
        return startIdle(ref.current, config, mobile);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, hidden]);
}

/** Open/closed state of a preview chat window with the hide animation and an automatic replay of the show animation when its settings change. */
export function useDialog(config: WidgetConfig, mobile: boolean, startOpen: boolean, replay: boolean) {
    const [open, setOpen] = useState(startOpen);
    const [leaving, setLeaving] = useState(false);
    const timer = useRef(0);
    const wait = leaveMs(config, mobile);
    const show = useCallback(() => {window.clearTimeout(timer.current); setLeaving(false); setOpen(true);}, []);
    const hide = useCallback(() => {
        window.clearTimeout(timer.current);
        if (wait <= 0) {setOpen(false); return;}
        setLeaving(true);
        timer.current = window.setTimeout(() => {setLeaving(false); setOpen(false);}, wait);
    }, [wait]);
    const jump = useCallback((value: boolean) => {window.clearTimeout(timer.current); setLeaving(false); setOpen(value);}, []);
    const dialog = dialogAnimation(config, mobile);
    const replayKey = `${dialog.name}|${dialog.ms}`;
    const first = useRef(true);
    useEffect(() => {
        if (first.current) {first.current = false; return;}
        if (!replay) return;
        window.clearTimeout(timer.current); setLeaving(false); setOpen(false);
        const id = window.setTimeout(() => setOpen(true), 80);
        return () => window.clearTimeout(id);
    }, [replayKey, replay]);
    return {open, leaving, show, hide, jump};
}