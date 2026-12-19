import {Head, Link} from '@inertiajs/react';
import {ScrollArea} from '@/components/ui/scroll-area';
import {Tabs, TabsList, TabsTrigger} from '@/components/ui/tabs';
import {useEffect, useMemo, useState, type ReactNode} from 'react';
import {ArrowLeft, Check, Globe, History, Save, Send} from 'lucide-react';
import {settingsLayout} from '@/layouts/settings-layout';
import {Alert, AlertDescription} from '@/components/ui/alert';
import {Button} from '@/components/ui/button';
import {Card, CardContent} from '@/components/ui/card';
import {Choice} from '@/components/Field';
import {LiveWidget, PhoneStage, Stage} from '@/components/widgets/Stage';
import {Section, type Edit} from '@/components/widgets/kit';
import {ButtonsSection, NotificationsSection, OperatorsSection, OptionsSection, RatingSection, type Department, type Operator} from '@/components/widgets/sections-basic';
import {AutoActionsSection, CaptchaSection, ConsentSection, ContactFormSection, DesignSection, InstallSection} from '@/components/widgets/sections-design';
import {api} from '@/lib/api';
import {cn} from '@/lib/utils';
import type {PreviewView} from '@/widgets/WidgetRuntime';
import type {WidgetConfig} from '@/widgets/types';

type Widget = {id: number; site_id: number; draft: WidgetConfig; revision: number; published_version: number | null; channel_public_id: string; versions: {version: number; configuration: WidgetConfig; created_at: string}[]};
type Props = {departments: Department[]; operators: Operator[]; sites: {id: number; name: string; origin: string}[]; defaults: WidgetConfig};

const SECTIONS: [string, string][] = [
    ['options', 'Опции'], ['rating', 'Оценка качества обслуживания'], ['operators', 'Назначить операторов'], ['buttons', 'Кнопки в чате'], ['notifications', 'Уведомления'], ['install', 'Установка'],
    ['design', 'Дизайн'], ['auto', 'Автоматические действия'], ['contacts', 'Форма контактов'], ['consents', 'Согласия пользователя'], ['captcha', 'Интеграция CAPTCHA'], ['history', 'Версии'],
];
const PREVIEWS: Record<string, PreviewView> = {rating: 'rating', buttons: 'buttons', contacts: 'contact', consents: 'consent', design: 'chat'};

export default function Builder({sites, defaults, departments, operators}: Props) {
    const [siteId, setSiteId] = useState('');
    const [widget, setWidget] = useState<Widget | null>(null);
    const [draft, setDraft] = useState(defaults);
    const [saved, setSaved] = useState(JSON.stringify(defaults));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [section, setSection] = useState(() => SECTIONS.find(([key]) => key === location.hash.slice(1))?.[0] ?? 'options');
    const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
    const [online, setOnline] = useState(true);
    const dirty = JSON.stringify(draft) !== saved;
    const edit: Edit = change => {setDraft(old => {const next = structuredClone(old); change(next); return next;}); setNotice('');};
    function accept(value: Widget) {setWidget(value); setDraft(value.draft); setSaved(JSON.stringify(value.draft));}
    function open(key: string) {setSection(key); history.replaceState(null, '', '#' + key);}
    async function load(id: string) {setSiteId(id); setWidget(null); setError(''); setNotice(''); if (!id) return; setBusy(true); try {accept((await api<{data: Widget}>('/api/v1/widgets/sites/' + id, {method: 'POST'})).data);} catch (e) {setError((e as Error).message);} finally {setBusy(false);}}
    async function save() {if (!widget) return; setBusy(true); setError(''); try {accept((await api<{data: Widget}>('/api/v1/widgets/' + widget.id, {method: 'PUT', body: {revision: widget.revision, configuration: draft}})).data); setNotice('Черновик сохранён. На сайте используется опубликованная версия.');} catch (e) {setError((e as Error).message);} finally {setBusy(false);}}
    async function publish() {if (!widget || dirty) return; setBusy(true); setError(''); try {accept((await api<{data: Widget}>('/api/v1/widgets/' + widget.id + '/publish', {method: 'POST', body: {revision: widget.revision}})).data); setNotice('Настройки опубликованы. Они применятся при следующем открытии виджета.');} catch (e) {setError((e as Error).message);} finally {setBusy(false);}}
    // «Каналы связи» opens a channel directly: /settings/messenger?site=ID#section.
    useEffect(() => {const id = new URLSearchParams(location.search).get('site'); if (id && sites.some(s => String(s.id) === id)) void load(id);}, []); // eslint-disable-line react-hooks/exhaustive-deps
    const site = sites.find(s => String(s.id) === siteId);
    const code = widget ? `<script src="${location.origin}/sdk/aidesk.js" data-channel="${widget.channel_public_id}" defer></script>` : '';
    const sectionProps = {draft, edit, busy};
    const designDesktop = section === 'design' && device === 'desktop';
    const designMobile = section === 'design' && device === 'mobile';
    const view = designDesktop ? undefined : PREVIEWS[section];
    const previewConfig = useMemo(() => ({...draft, buttons: {...draft.buttons, items: draft.buttons.items.filter(Boolean)}}), [draft]);
    const content: ReactNode = !widget ? null : {
        options: <OptionsSection {...sectionProps} departments={departments}/>,
        rating: <RatingSection {...sectionProps}/>,
        operators: <OperatorsSection {...sectionProps} operators={operators}/>,
        buttons: <ButtonsSection {...sectionProps}/>,
        notifications: <NotificationsSection {...sectionProps}/>,
        install: <InstallSection code={code} origin={site?.origin ?? ''} channel={widget.channel_public_id}/>,
        design: <DesignSection {...sectionProps} device={device} setDevice={setDevice} online={online} setOnline={setOnline}/>,
        auto: <AutoActionsSection {...sectionProps} defaultRules={defaults.auto_actions.rules}/>,
        contacts: <ContactFormSection {...sectionProps}/>,
        consents: <ConsentSection {...sectionProps}/>,
        captcha: <CaptchaSection {...sectionProps}/>,
        history: <Section title="Версии" description="Каждая публикация создаёт неизменяемый снимок настроек. Восстановите версию в черновик, чтобы опубликовать её заново.">
            <div className="flex items-center gap-2 text-sm"><History className="text-primary size-4"/>История публикаций</div>
            {widget.versions.length === 0 && <p className="text-muted-foreground text-sm">Пока нет опубликованных версий.</p>}
            {widget.versions.map(v => <article key={v.version} className="flex items-center justify-between gap-3 rounded-xl border p-4"><div className="text-sm"><strong>Версия {v.version}</strong><p className="text-muted-foreground mt-1 text-xs">{new Date(v.created_at).toLocaleString('ru')}</p></div><Button variant="outline" disabled={busy} onClick={() => {setDraft(v.configuration); setNotice('Версия восстановлена в редактор. Сохраните черновик и опубликуйте для применения.');}}>В черновик</Button></article>)}
        </Section>,
    }[section] ?? null;
    return <><Head title="Настройки канала"/><ScrollArea className="min-h-0 flex-1"><div className="mx-auto w-full max-w-7xl p-5 sm:p-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4"><div><Link href="/settings/channels" className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"><ArrowLeft className="size-3.5"/>Каналы связи</Link><h1 className="mt-2 text-3xl font-semibold">{widget ? `Настройки канала ${site?.name ?? ''}` : 'Чат для сайта'}</h1><p className="text-muted-foreground mt-2 text-sm">Отдельные настройки, оформление и публикация для каждого сайта.</p></div>
            <div className="grid min-w-60 gap-2 text-sm"><span>Сайт</span><Choice ariaLabel="Сайт виджета" placeholder="Выберите сайт" value={siteId} disabled={busy} onValueChange={value => void load(value)} options={sites.map(s => ({value: String(s.id), label: s.name}))}/></div></div>
        {!sites.length && <Card><CardContent><Globe className="text-primary mb-4"/><h2 className="font-semibold">Сначала добавьте сайт</h2><p className="text-muted-foreground mt-2 text-sm">Свяжите сайт с автосалоном в настройках организации.</p><Link href="/settings/organization" className="text-primary mt-4 inline-block">Добавить сайт →</Link></CardContent></Card>}
        {error && <Alert variant="destructive" className="mb-4"><AlertDescription className="flex w-full flex-wrap items-center justify-between gap-3"><span>{error}</span>{widget && <Button variant="outline" disabled={busy} onClick={() => void load(siteId)}>Загрузить актуальные настройки</Button>}</AlertDescription></Alert>}
        {notice && <Alert role="status" className="mb-4"><AlertDescription>{notice}</AlertDescription></Alert>}
        {widget && <>
            <div className="bg-card mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"><span className="text-sm">{widget.published_version ? <><Check size={14} className="text-primary mr-2 inline"/>Опубликована версия {widget.published_version}</> : 'Ещё не опубликован'}<span className="text-muted-foreground ml-3">{dirty ? 'Есть несохранённые изменения' : `Черновик · ревизия ${widget.revision}`}</span></span>
                <div className="flex gap-2"><Button variant="outline" disabled={busy || !dirty} onClick={() => void save()}><Save size={15}/>Сохранить черновик</Button><Button disabled={busy || dirty} onClick={() => void publish()}><Send size={15}/>Опубликовать</Button></div></div>
            <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
                <Tabs value={section} onValueChange={value => open(value)} className="lg:sticky lg:top-0"><TabsList aria-label="Разделы настроек канала" className="bg-card h-auto w-full justify-start gap-1 overflow-x-auto rounded-xl border p-2 lg:flex-col lg:items-stretch lg:overflow-visible">{SECTIONS.map(([key, title]) => <TabsTrigger key={key} value={key} className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground text-muted-foreground flex-none justify-start px-3 py-2 data-[state=active]:shadow-none lg:w-full">{title}</TabsTrigger>)}</TabsList></Tabs>
                <div className={cn('grid min-w-0 items-start gap-8', view && 'xl:grid-cols-[minmax(0,1fr)_23rem]')}>
                    <section className="bg-card min-w-0 rounded-xl border p-5 shadow-sm sm:p-6">{content}</section>
                    {view && <aside className="min-w-0 xl:sticky xl:top-0">{designMobile ? <PhoneStage config={previewConfig} online={online} onOnlineChange={setOnline}/> : <Stage config={previewConfig} view={view} online={online} onOnlineChange={setOnline}/>}</aside>}
                </div>
            </div></>}
        {widget && designDesktop && <LiveWidget config={previewConfig} online={online}/>}
        {!widget && sites.length > 0 && !busy && <div className="text-muted-foreground rounded-xl border border-dashed py-20 text-center">Выберите сайт, чтобы настроить его чат.</div>}
        {busy && !widget && <p role="status" className="text-muted-foreground py-16 text-center">Загружаем настройки…</p>}
    </div></ScrollArea></>;
}
Builder.layout = settingsLayout('Настройка канала', {bare: true, crumbs: [{title: 'Каналы связи', href: '/settings/channels'}]});
