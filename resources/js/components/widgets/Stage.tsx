import {useEffect, useMemo, useRef} from 'react';
import {BookOpen, ChevronLeft, ChevronRight, Copy, Link2, Lock, Navigation, RotateCw, Share} from 'lucide-react';
import {Switch} from '@/components/ui/switch';
import {Label} from '@/components/ui/label';
import {buttonAnimation, launcherClass, launcherInner, rootVars, STATIC_CSS, windowClass, windowVars} from '@/widgets/theme';
import {WidgetRuntime, type PreviewView} from '@/widgets/WidgetRuntime';
import type {WidgetConfig} from '@/widgets/types';
import {useDialog, useIdle} from './animation';

const hoverOpens = (config: WidgetConfig) => {const a = buttonAnimation(config, false); return a.shape === 'round' && a.hover === 'dialog';};

function useShown(config: WidgetConfig, online: boolean) {
    return useMemo(() => ({...config, online}), [config, online]);
}

export function OnlineSwitch({online, onChange}: {online: boolean; onChange: (value: boolean) => void}) {
    return <div className="flex items-center gap-2"><Switch id="stage-online" checked={online} onCheckedChange={onChange}/><Label htmlFor="stage-online" className="text-xs">Операторы в сети</Label></div>;
}

/** Live preview block: the same launcher markup, stylesheet and chat window component the visitor gets on the website. Sends no requests. */
export function Stage({config, view, online, onOnlineChange, startOpen = true}: {config: WidgetConfig; view: PreviewView; online: boolean; onOnlineChange: (value: boolean) => void; startOpen?: boolean}) {
    const shown = useShown(config, online);
    const {open, leaving, show, hide, jump} = useDialog(shown, false, startOpen, false);
    useEffect(() => jump(startOpen), [startOpen, view, jump]);
    const button = useRef<HTMLButtonElement>(null);
    const hidden = open && !leaving;
    useIdle(button, shown, false, hidden);
    const label = online ? config.design.texts.online_title : config.design.texts.offline_title;
    return <div className="space-y-3">
        <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-medium">Предпросмотр</h2><OnlineSwitch online={online} onChange={onOnlineChange}/></div>
        <div className="aw-root bg-muted/40 relative mx-auto overflow-hidden rounded-xl border" style={{...rootVars(shown), height: 560}}>
            <style>{STATIC_CSS}</style>
            <div aria-hidden="true" className="space-y-3 p-6 opacity-60"><div className="bg-border h-4 w-1/3 rounded"/><div className="bg-border h-3 w-4/5 rounded"/><div className="bg-border h-3 w-3/5 rounded"/><div className="bg-border mt-6 h-24 rounded"/></div>
            <button ref={button} type="button" aria-label={label} className={launcherClass(shown, false) + (hidden ? ' aw-hidden' : '')} style={{position: 'absolute'}} onClick={show} onMouseEnter={() => {if (hoverOpens(shown)) show();}} dangerouslySetInnerHTML={{__html: launcherInner(shown, online, config.design.desktop.shape)}}/>
            {open && <div className={windowClass(shown, false) + ' aw-open' + (leaving ? ' aw-leave' : '')} style={{position: 'absolute', ...windowVars(shown, false)}}><WidgetRuntime configuration={shown} preview previewView={view} embedded onClose={hide}/></div>}
        </div>
        <p className="text-muted-foreground text-center text-xs">Без создания сессий, сообщений и обращений</p>
    </div>;
}

/** Desktop design preview: the widget sits at the bottom of the screen exactly like on an installed site. */
export function LiveWidget({config, online}: {config: WidgetConfig; online: boolean}) {
    const shown = useShown(config, online);
    const {open, leaving, show, hide} = useDialog(shown, false, false, true);
    const button = useRef<HTMLButtonElement>(null);
    const hidden = open && !leaving;
    useIdle(button, shown, false, hidden);
    const label = online ? config.design.texts.online_title : config.design.texts.offline_title;
    return <div className="aw-root" style={rootVars(shown)} data-live-widget="">
        <style>{STATIC_CSS}</style>
        <button ref={button} type="button" aria-label={label} className={launcherClass(shown, false) + (hidden ? ' aw-hidden' : '')} style={{zIndex: 40}} onClick={show} onMouseEnter={() => {if (hoverOpens(shown)) show();}} dangerouslySetInnerHTML={{__html: launcherInner(shown, online, config.design.desktop.shape)}}/>
        {open && <div className={windowClass(shown, false) + ' aw-open' + (leaving ? ' aw-leave' : '')} style={{zIndex: 39, ...windowVars(shown, false)}}><WidgetRuntime configuration={shown} preview previewView="chat" embedded onClose={hide}/></div>}
    </div>;
}

/** Mobile design preview: an iPhone-like device with the round launcher in the page corner; the chat opens full screen inside it. */
export function PhoneStage({config, online, onOnlineChange}: {config: WidgetConfig; online: boolean; onOnlineChange: (value: boolean) => void}) {
    const shown = useShown(config, online);
    const {open, leaving, show, hide} = useDialog(shown, true, false, true);
    const button = useRef<HTMLButtonElement>(null);
    const hidden = open && !leaving;
    useIdle(button, shown, true, hidden);
    const label = online ? config.design.texts.online_title : config.design.texts.offline_title;
    return <div className="space-y-3">
        <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-medium">Предпросмотр</h2><OnlineSwitch online={online} onChange={onOnlineChange}/></div>
        <div className="relative mx-auto" style={{width: 290, height: 605}}>
            <span aria-hidden="true" className="absolute -left-[2px] w-[3px] rounded-l bg-[#4A4A4D]" style={{top: 58, height: 14}}/>
            <span aria-hidden="true" className="absolute -left-[2px] w-[3px] rounded-l bg-[#4A4A4D]" style={{top: 86, height: 30}}/>
            <span aria-hidden="true" className="absolute -left-[2px] w-[3px] rounded-l bg-[#4A4A4D]" style={{top: 126, height: 30}}/>
            <span aria-hidden="true" className="absolute -right-[2px] w-[3px] rounded-r bg-[#4A4A4D]" style={{top: 110, height: 48}}/>
            <div className="absolute inset-0 bg-black ring-1 ring-[#8A8A8E]" style={{borderRadius: 44}}/>
            <div className="absolute overflow-hidden bg-white" style={{inset: 10, borderRadius: 34}}>
                <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-white px-5 text-[#000]" style={{height: 34, fontSize: 12}}>
                    <span className="flex items-center gap-1 font-semibold">9:41<Navigation className="size-2.5" fill="currentColor" aria-hidden="true"/></span>
                    <span aria-hidden="true" className="absolute top-0 left-1/2 -translate-x-1/2 rounded-b-[12px] bg-black" style={{width: '41%', height: 22}}/>
                    <span className="flex items-center gap-1">
                        <svg viewBox="0 0 17 11" className="h-2.5 w-3.5" fill="currentColor" aria-hidden="true"><rect x="0" y="7" width="3" height="4" rx="0.6"/><rect x="4.6" y="5" width="3" height="6" rx="0.6" opacity="0.35"/><rect x="9.2" y="2.5" width="3" height="8.5" rx="0.6" opacity="0.35"/><rect x="13.8" y="0" width="3" height="11" rx="0.6" opacity="0.35"/></svg>
                        <Link2 className="size-3" strokeWidth={2.5} aria-hidden="true"/>
                        <span className="rounded-[3px] bg-[#F5C242] px-1 text-[8px] leading-[11px] font-semibold">32</span>
                    </span>
                </div>
                <div className="absolute inset-x-0 overflow-hidden" style={{top: 34, bottom: 82}}>
                    <div aria-hidden="true" className="absolute inset-x-1.5 top-0 space-y-1.5 pt-0.5">
                        <div className="flex items-center gap-2 bg-[#F0F0F0] px-2" style={{height: 48}}><span className="shrink-0 rounded-full bg-[#D4D4D4]" style={{width: 34, height: 34}}/><span className="ml-auto h-3 w-9 bg-[#D4D4D4]"/><span className="h-3 w-9 bg-[#D4D4D4]"/><span className="h-3 w-9 bg-[#D4D4D4]"/></div>
                        <div className="grid grid-cols-3 gap-1.5 pt-1.5"><div className="bg-[#F0F0F0]" style={{height: 100}}/><div className="bg-[#F0F0F0]" style={{height: 100}}/><div className="bg-[#F0F0F0]" style={{height: 100}}/></div>
                        <div className="mt-1.5 bg-[#F0F0F0]" style={{height: 104}}/>
                        <div style={{height: 70}}/>
                        <div className="bg-[#D4D4D4]" style={{height: 28}}/>
                        <div className="space-y-2 pt-1"><div className="h-[7px] bg-[#F0F0F0]"/><div className="h-[7px] bg-[#F0F0F0]"/><div className="h-[7px] bg-[#F0F0F0]"/><div className="h-[7px] bg-[#F0F0F0]"/></div>
                    </div>
                    <div className="aw-root absolute inset-0" style={rootVars(shown)}>
                        <style>{STATIC_CSS}</style>
                        <button ref={button} type="button" aria-label={label} className={launcherClass(shown, true) + (hidden ? ' aw-hidden' : '')} style={{position: 'absolute'}} onClick={show} dangerouslySetInnerHTML={{__html: launcherInner(shown, online, 'round')}}/>
                        {open && <div className={windowClass(shown, true) + ' aw-open' + (leaving ? ' aw-leave' : '')} style={{position: 'absolute', height: '100%', borderRadius: 0, ...windowVars(shown, true)}}><WidgetRuntime configuration={shown} preview previewView="chat" embedded compact onClose={hide}/></div>}
                    </div>
                </div>
                <div className="absolute inset-x-0 bottom-0 bg-[#F8F8F9]" style={{height: 82}}>
                    <div className="mx-3 mt-1.5 flex items-center justify-between rounded-[10px] bg-white px-2.5 shadow-[0_0_0_0.5px_rgba(0,0,0,0.08)]" style={{height: 28}}>
                        <span className="text-[10px] font-semibold text-[#1F1F1F]">A<span className="text-[8px]">A</span></span>
                        <span className="flex min-w-0 items-center gap-1 text-[12px] text-[#1F1F1F]"><Lock className="size-2.5 text-[#8A8A8E]" fill="currentColor" aria-hidden="true"/><span className="truncate">сайт клиента</span></span>
                        <RotateCw className="size-3 text-[#1F1F1F]" aria-hidden="true"/>
                    </div>
                    <div className="mt-1 flex items-center justify-around px-3 text-[#007AFF]"><ChevronLeft className="size-5" aria-hidden="true"/><ChevronRight className="size-5" aria-hidden="true"/><Share className="size-4" aria-hidden="true"/><BookOpen className="size-4" aria-hidden="true"/><Copy className="size-4" aria-hidden="true"/></div>
                    <span aria-hidden="true" className="absolute bottom-1.5 left-1/2 h-1 w-[36%] -translate-x-1/2 rounded-full bg-black"/>
                </div>
            </div>
        </div>
        <p className="text-muted-foreground text-center text-xs">Без создания сессий, сообщений и обращений</p>
    </div>;
}
