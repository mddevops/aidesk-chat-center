import {useEffect, useId, useState} from 'react';
import {Check, ChevronDown, ChevronUp, Copy, Mail, Pencil, Plus, Trash2, X} from 'lucide-react';
import {Alert, AlertDescription} from '@/components/ui/alert';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {RadioGroup, RadioGroupItem} from '@/components/ui/radio-group';
import {Switch} from '@/components/ui/switch';
import {Tabs, TabsContent, TabsList, TabsTrigger} from '@/components/ui/tabs';
import {Textarea} from '@/components/ui/textarea';
import {Checkbox} from '@/components/ui/checkbox';
import {Choice} from '@/components/Field';
import {cn} from '@/lib/utils';
import {CLIENT_COLORS, DEFAULT_DESKTOP_ANIMATION, DEFAULT_MOBILE_ANIMATION, DIALOG_OPTIONS, FONTS, GRADIENTS, HOVER_OPTIONS, ICONS, iconSvg, IDLE_OPTIONS, paint, PATTERNS, POSITIONS, RECT_IDLE_OPTIONS} from '@/widgets/theme';
import {OnlineSwitch} from './Stage';
import type {Condition, DesktopAnimation, DialogEffect, MobileAnimation, Offset, Position, Rule} from '@/widgets/types';
import {Group, Section, SelectRow, SwitchRow, TextRow, type SectionProps} from './kit';

const OFFSETS: [string, string][] = [['default', 'По умолчанию'], ['small', 'Меньше'], ['large', 'Больше']];

function Swatch({background, selected, label, onClick}: {background: string; selected: boolean; label: string; onClick: () => void}) {
    return <Button type="button" variant="outline" size="icon" aria-label={label} aria-pressed={selected} onClick={onClick} className={cn('relative size-9 rounded-full border-black/10 p-0 hover:opacity-90', selected && 'ring-primary ring-2 ring-offset-2 ring-offset-background')} style={{background}}>{selected && <Check className="mx-auto size-4 text-white drop-shadow"/>}</Button>;
}

const MOBILE_COLORS = ['#2f324a', '#e5484d', '#e5558c', '#a855c7', '#7c5cd6', '#4f5bd5', '#1e88ff', '#0ea5e9', '#06b6d4', '#14a38b', '#22a559', '#65b72e', '#d4a80f', '#f59e0b', '#f2700f', '#d9482b', '#8d6e63', '#6b7280'];

/** Whole-number field that keeps free typing and applies the value only when it is inside the allowed range (clamped on blur). */
function NumberRow({label, value, min, max, unit, hint, onChange}: {label: string; value: number; min: number; max: number; unit: string; hint?: string; onChange: (value: number) => void}) {
    const [text, setText] = useState(String(value));
    useEffect(() => setText(String(value)), [value]);
    const id = useId();
    const commit = () => {const n = Math.min(max, Math.max(min, Math.round(Number(text) || min))); setText(String(n)); onChange(n);};
    return <div className="grid gap-2"><Label htmlFor={id}>{label}</Label>
        <div className="flex items-center gap-2"><Input id={id} type="number" inputMode="numeric" min={min} max={max} className="w-32" autoComplete="off" value={text}
            onChange={e => {setText(e.target.value); const n = Number(e.target.value); if (e.target.value !== '' && Number.isInteger(n) && n >= min && n <= max) onChange(n);}} onBlur={commit}/><span className="text-muted-foreground text-sm">{unit}</span></div>
        {hint && <p className="text-muted-foreground text-xs">{hint}</p>}</div>;
}

const INTERVAL_HINT = '0 — анимация идёт непрерывно. Больше нуля: один полный цикл, затем пауза на заданное число секунд.';
const MOBILE_DIALOG_OPTIONS = DIALOG_OPTIONS.filter(([key]) => key !== 'bounce');

function AnimationGroup({draft, edit, device}: Pick<SectionProps, 'draft' | 'edit'> & {device: 'desktop' | 'mobile'}) {
    const desktop = device === 'desktop';
    const d = {...DEFAULT_DESKTOP_ANIMATION, ...draft.design.desktop.animation} as DesktopAnimation;
    const m = {...DEFAULT_MOBILE_ANIMATION, ...draft.design.mobile.animation} as MobileAnimation;
    const round = !desktop || draft.design.desktop.shape === 'round';
    const setDesktop = (patch: Partial<DesktopAnimation>) => edit(x => {x.design.desktop.animation = {...DEFAULT_DESKTOP_ANIMATION, ...x.design.desktop.animation, ...patch};});
    const setMobile = (patch: Partial<MobileAnimation>) => edit(x => {x.design.mobile.animation = {...DEFAULT_MOBILE_ANIMATION, ...x.design.mobile.animation, ...patch};});
    const a = desktop ? d : m;
    const interval = a.interval_seconds;
    const patch = (value: Partial<DesktopAnimation & MobileAnimation>) => desktop ? setDesktop(value) : setMobile(value);
    return <Group title="Анимация">
        {desktop && round && <SelectRow label="При наведении" value={d.hover} options={HOVER_OPTIONS} onChange={value => setDesktop({hover: value as DesktopAnimation['hover']})}/>}
        {desktop && !round
            ? <SelectRow label="Анимация покоя" value={d.rect_idle} options={RECT_IDLE_OPTIONS} hint="Привлекает внимание, пока кнопку не нажали." onChange={value => setDesktop({rect_idle: value as DesktopAnimation['rect_idle']})}/>
            : <SelectRow label="Анимация покоя" value={a.idle} options={IDLE_OPTIONS} hint="Привлекает внимание, пока кнопку не нажали." onChange={value => patch({idle: value as DesktopAnimation['idle']})}/>}
        <NumberRow label="Интервал" value={interval} min={0} max={60} unit="сек" hint={INTERVAL_HINT} onChange={value => patch({interval_seconds: value})}/>
        {round ? <>
            <SelectRow label="Эффект" value={a.dialog_animation} options={desktop ? DIALOG_OPTIONS : MOBILE_DIALOG_OPTIONS} hint="Как окно чата появляется и скрывается у кнопки." onChange={value => patch({dialog_animation: value as DialogEffect})}/>
            {a.dialog_animation !== 'none' && <NumberRow label="Длительность" value={a.dialog_ms} min={100} max={2000} unit="мс" onChange={value => patch({dialog_ms: value})}/>}
        </> : <p className="text-muted-foreground text-xs">Окно чата выезжает из прямоугольной кнопки. Для круглой кнопки доступны эффекты появления окна.</p>}
    </Group>;
}

function IconPicker({value, background, to, onPick}: {value: string; background: string; to: string; onPick: (key: string) => void}) {
    return <div role="group" aria-label="Иконка кнопки" className="flex flex-wrap gap-2.5">{Object.entries(ICONS).map(([key, icon]) => <Button key={key} type="button" variant="ghost" size="icon" title={icon.title} aria-label={`Иконка: ${icon.title}`} aria-pressed={value === key} onClick={() => onPick(key)}
        className={cn('size-12 rounded-full p-0 text-white hover:opacity-90 [&_svg]:size-6!', value === key && 'ring-primary ring-2 ring-offset-2 ring-offset-background')}
        style={{background, ['--aw-to' as string]: to}} dangerouslySetInnerHTML={{__html: iconSvg(key, 24)}}/>)}</div>;
}

export function DesignSection({draft, edit, device, setDevice, online, setOnline}: SectionProps & {device: 'desktop' | 'mobile'; setDevice: (device: 'desktop' | 'mobile') => void; online: boolean; setOnline: (value: boolean) => void}) {
    const design = draft.design, color = design.color, desktop = device === 'desktop';
    const presetIndex = GRADIENTS.findIndex(([from, to]) => from === color.from && to === color.to);
    const mobile = design.mobile;
    return <Section title="Дизайн" description="Сделайте чат ещё удобнее, используя настройки дизайна. Это поможет органично вписать чат на сайт и повысить конверсию. Изменения сразу видны на виджете.">
        <Tabs value={device} onValueChange={value => setDevice(value as 'desktop' | 'mobile')}>
            <TabsList aria-label="Версия сайта"><TabsTrigger value="desktop" aria-label="Версия для ПК">Версия для ПК</TabsTrigger><TabsTrigger value="mobile" aria-label="Мобильная версия">Мобильная версия</TabsTrigger></TabsList>
            {desktop ? <TabsContent value="desktop" className="mt-6 space-y-8">
                <div className="bg-muted/40 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"><span className="text-muted-foreground">Виджет показан внизу страницы, как на установленном сайте. Нажмите на него, чтобы открыть окно чата.</span><OnlineSwitch online={online} onChange={setOnline}/></div>
                <Group title="Форма окна">
                    <RadioGroup className="grid-cols-2 gap-3 sm:max-w-sm" value={design.desktop.shape} onValueChange={value => edit(d => {d.design.desktop.shape = value as 'rect' | 'round';})}>
                        {([['rect', 'Прямоугольная'], ['round', 'Круглая']] as const).map(([value, title]) => <Label key={value} htmlFor={`shape-${value}`} className={cn('flex cursor-pointer flex-col items-center gap-3 rounded-lg border p-4 font-normal', design.desktop.shape === value && 'border-primary ring-primary/30 ring-2')}>
                            <RadioGroupItem id={`shape-${value}`} value={value} className="sr-only"/>
                            <span className="flex h-12 items-end">{value === 'rect' ? <span className="bg-muted-foreground block h-3 w-14 rounded-t-md rounded-tr-xl"/> : <span className="bg-muted-foreground block size-10 rounded-full"/>}</span>{title}</Label>)}
                    </RadioGroup>
                </Group>
                <Group title="Расположение">
                    <SelectRow label="Расположение кнопки" value={design.desktop.position} options={POSITIONS} onChange={value => edit(d => {d.design.desktop.position = value as Position;})}/>
                    {design.desktop.shape === 'round' && <SelectRow label="Отступ снизу" value={design.desktop.round_offset} options={OFFSETS} onChange={value => edit(d => {d.design.desktop.round_offset = value as Offset;})}/>}
                </Group>
                <Group title="Иконка кнопки">
                    <IconPicker value={design.icon} background={paint(draft)} to={design.color.mode === 'solid' ? design.color.from : design.color.to} onPick={key => edit(d => {d.design.icon = key;})}/>
                </Group>
                <AnimationGroup draft={draft} edit={edit} device="desktop"/>
                <Group title="Шрифт">
                    <SelectRow label="Гарнитура" value={design.font.family} options={FONTS.map(f => [f, f] as [string, string])} onChange={value => edit(d => {d.design.font.family = value;})}/>
                    <SelectRow label="Размер" value={String(design.font.size)} options={[11, 12, 13, 14, 15, 16].map(n => [String(n), `${n} px`] as [string, string])} onChange={value => edit(d => {d.design.font.size = Number(value);})}/>
                    <SelectRow label="Начертание" value={design.font.weight} options={[['normal', 'Нормальное'], ['bold', 'Полужирное'], ['italic', 'Курсивное'], ['bold_italic', 'Полужирное курсивное']]} onChange={value => edit(d => {d.design.font.weight = value as typeof design.font.weight;})}/>
                    <SelectRow label="Цвет" ariaLabel="Цвет (тема окна)" value={design.font.theme} options={[['auto', 'Автоматический'], ['light', 'Светлый'], ['dark', 'Тёмный']]} onChange={value => edit(d => {d.design.font.theme = value as typeof design.font.theme;})}/>
                </Group>
                <Group title="Цвет">
                    <div className="flex flex-wrap items-center gap-4"><span className="text-sm">Окно в чате:</span>
                        <RadioGroup className="flex gap-4" value={color.mode} onValueChange={value => edit(d => {d.design.color.mode = value as 'solid' | 'gradient';})}>
                            <div className="flex items-center gap-2"><RadioGroupItem id="mode-solid" value="solid"/><Label htmlFor="mode-solid" className="font-normal">Цвет</Label></div>
                            <div className="flex items-center gap-2"><RadioGroupItem id="mode-gradient" value="gradient"/><Label htmlFor="mode-gradient" className="font-normal">Градиент</Label></div>
                        </RadioGroup></div>
                    <div className="flex flex-wrap gap-2.5">{GRADIENTS.map(([from, to], index) => <Swatch key={index} label={`${color.mode === 'solid' ? 'Цвет' : 'Градиент'} ${index + 1}`} background={color.mode === 'solid' ? from : `linear-gradient(135deg,${from},${to})`} selected={color.mode === 'solid' ? color.from === from : presetIndex === index} onClick={() => edit(d => {d.design.color.from = from; d.design.color.to = color.mode === 'solid' ? from : to;})}/>)}</div>
                    <div className="flex flex-wrap items-center gap-4 text-sm">
                        <label className="flex items-center gap-2">{color.mode === 'solid' ? 'Свой цвет' : 'Начало'}<Input type="color" aria-label={color.mode === 'solid' ? 'Свой цвет' : 'Начало градиента'} className="h-9 w-12 cursor-pointer p-1" value={color.from} onChange={e => edit(d => {d.design.color.from = e.target.value; if (d.design.color.mode === 'solid') d.design.color.to = e.target.value;})}/></label>
                        {color.mode === 'gradient' && <label className="flex items-center gap-2">Конец<Input type="color" aria-label="Конец градиента" className="h-9 w-12 cursor-pointer p-1" value={color.to} onChange={e => edit(d => {d.design.color.to = e.target.value;})}/></label>}
                    </div>
                    <div className="grid gap-2"><Label>Сообщения клиента</Label><div className="flex flex-wrap items-center gap-2.5">{CLIENT_COLORS.map(value => <Swatch key={value} label={`Цвет сообщений ${value}`} background={value} selected={design.client_message === value} onClick={() => edit(d => {d.design.client_message = value;})}/>)}<Input type="color" aria-label="Свой цвет сообщений" className="h-9 w-12 cursor-pointer p-1" value={design.client_message} onChange={e => edit(d => {d.design.client_message = e.target.value;})}/></div></div>
                </Group>
                <Group title="Узор">
                    <div className="flex flex-wrap gap-2.5">{['none', ...Object.keys(PATTERNS)].map((key, index) => <Button key={key} type="button" variant="outline" size="icon" aria-label={key === 'none' ? 'Без узора' : `Узор ${index}`} aria-pressed={design.pattern === key} onClick={() => edit(d => {d.design.pattern = key;})} className={cn('size-11 rounded-full bg-white p-0 hover:bg-white dark:bg-white dark:hover:bg-white', design.pattern === key && 'ring-primary ring-2 ring-offset-2 ring-offset-background')} style={{backgroundImage: key === 'none' ? undefined : PATTERNS[key].replace('.16', '.6'), backgroundSize: '32px 32px'}}/>)}</div>
                </Group>
                <Group title="Текст">
                    <TextRow label="Шапка онлайн-чата" max={60} value={design.texts.online_title} hint="Текст на кнопке, когда операторы в сети." onChange={value => edit(d => {d.design.texts.online_title = value;})}/>
                    <TextRow label="Шапка офлайн-чата" max={60} value={design.texts.offline_title} hint="Текст на кнопке, когда операторов нет." onChange={value => edit(d => {d.design.texts.offline_title = value;})}/>
                    <TextRow label="Заголовок окна" max={60} value={design.texts.header_title} onChange={value => edit(d => {d.design.texts.header_title = value;})}/>
                    <TextRow label="Подзаголовок окна" max={60} value={design.texts.header_subtitle} onChange={value => edit(d => {d.design.texts.header_subtitle = value;})}/>
                    <TextRow label="Подпись под именем оператора" max={40} value={design.texts.agent_title ?? 'Консультант'} hint="Показывается в окне чата под именем оператора, который сейчас в сети." onChange={value => edit(d => {d.design.texts.agent_title = value;})}/>
                    <TextRow label="Приветствие" multiline max={300} value={design.texts.greeting} onChange={value => edit(d => {d.design.texts.greeting = value;})}/>
                    <TextRow label="Офлайн-сообщение" multiline max={300} value={design.texts.offline_message} onChange={value => edit(d => {d.design.texts.offline_message = value;})}/>
                </Group>
            </TabsContent> : <TabsContent value="mobile" className="mt-6 space-y-8">
                <p className="text-muted-foreground text-sm">В мобильной версии кнопка всегда круглая. Оформление окна чата берётся из версии для ПК.</p>
                <Group title="Расположение">
                    <div className="flex flex-wrap items-center gap-4 text-sm"><span>Расположение:</span>
                        <RadioGroup className="flex gap-4" value={mobile.position} onValueChange={value => edit(d => {d.design.mobile.position = value as 'left' | 'right';})}>
                            <div className="flex items-center gap-2"><RadioGroupItem id="mobile-left" value="left"/><Label htmlFor="mobile-left" className="font-normal">Слева</Label></div>
                            <div className="flex items-center gap-2"><RadioGroupItem id="mobile-right" value="right"/><Label htmlFor="mobile-right" className="font-normal">Справа</Label></div>
                        </RadioGroup></div>
                    <SelectRow label="Отступ снизу" value={mobile.round_offset} options={OFFSETS} onChange={value => edit(d => {d.design.mobile.round_offset = value as Offset;})}/>
                </Group>
                <Group title="Иконка кнопки">
                    <IconPicker value={design.icon} background={mobile.use_desktop_color ? paint(draft) : mobile.color} to={mobile.use_desktop_color ? (color.mode === 'solid' ? color.from : color.to) : mobile.color} onPick={key => edit(d => {d.design.icon = key;})}/>
                </Group>
                <AnimationGroup draft={draft} edit={edit} device="mobile"/>
                <Group title="Цвет кнопки">
                    <label className="flex items-center gap-2 text-sm"><Checkbox aria-label="Использовать цвет виджета для компьютера" checked={mobile.use_desktop_color} onCheckedChange={checked => edit(d => {d.design.mobile.use_desktop_color = checked === true;})}/>Использовать цвет виджета для компьютера</label>
                    <div className={cn('flex flex-wrap items-center gap-2.5', mobile.use_desktop_color && 'pointer-events-none opacity-50')} aria-disabled={mobile.use_desktop_color}>
                        {MOBILE_COLORS.map(value => <Swatch key={value} label={`Цвет кнопки ${value}`} background={value} selected={!mobile.use_desktop_color && mobile.color === value} onClick={() => edit(d => {d.design.mobile.color = value;})}/>)}
                        <Input type="color" aria-label="Свой цвет кнопки" disabled={mobile.use_desktop_color} className="h-9 w-12 cursor-pointer p-1" value={mobile.color} onChange={e => edit(d => {d.design.mobile.color = e.target.value;})}/>
                    </div>
                </Group>
            </TabsContent>}
        </Tabs>
    </Section>;
}
const CONDITION_LABELS: Record<string, string> = {
    once: 'Выполнить это действие только один раз', operators_online: 'Наличие операторов в онлайне', hour: 'Час дня', weekday: 'День недели',
    page_title: 'Заголовок текущей страницы', page_url: 'URL текущей страницы', pages_viewed: 'Количество просмотренных страниц', time_on_page: 'Время на странице',
    time_on_site: 'Время на сайте', since_close: 'Время от закрытия окна чата', since_first_message: 'Время от первого сообщения посетителя',
    since_last_invite: 'Время от последнего активного приглашения', visits: 'Количество визитов', scroll: 'Положение прокрутки страницы',
    mouse_top: 'Указатель мыши пересек верхнюю границу', ab_group: 'A/B группа',
};
const OPERATORS: Record<string, [string, string][]> = {
    numeric: [['gt', '>'], ['lt', '<'], ['eq', '=']], time: [['gt', '>'], ['lt', '<']], text: [['contains', 'содержит'], ['not_contains', 'не содержит'], ['eq', 'равно']], single: [['eq', '=']],
};
const kindOf = (type: string) => ['page_title', 'page_url'].includes(type) ? 'text' : ['time_on_page', 'time_on_site', 'since_close', 'since_first_message', 'since_last_invite', 'scroll'].includes(type) ? 'time' : ['hour', 'weekday', 'pages_viewed', 'visits'].includes(type) ? 'numeric' : ['once', 'mouse_top'].includes(type) ? 'none' : 'single';
const defaultCondition = (type: string): Condition => {
    const kind = kindOf(type);
    return {type, op: kind === 'text' ? 'contains' : kind === 'numeric' || kind === 'time' ? 'gt' : 'eq', value: type === 'operators_online' ? 'yes' : type === 'ab_group' ? 'A' : kind === 'text' ? '' : kind === 'none' ? null : type === 'weekday' ? 1 : 10};
};
const ACTION_LABELS: Record<string, string> = {invite_message: 'Показать посетителю приглашение от имени оператора', offline_invite: 'Отправить приглашение заполнить офлайн-форму', hide_label: 'Скрыть ярлык', system_message: 'Отобразить системное сообщение в чате'};
const WEEKDAYS = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];

function ConditionRow({condition, onChange, onRemove}: {condition: Condition; onChange: (condition: Condition) => void; onRemove: () => void}) {
    const kind = kindOf(condition.type);
    const unit = condition.type === 'scroll' ? '%' : kind === 'time' ? 'сек' : '';
    return <div className="flex flex-wrap items-center gap-2">
        <Choice ariaLabel="Условие" className="w-72 max-w-full" value={condition.type} onValueChange={value => onChange(defaultCondition(value))} options={Object.entries(CONDITION_LABELS).map(([key, title]) => ({value: key, label: title}))}/>
        {kind !== 'none' && kind !== 'single' && <Choice ariaLabel="Сравнение" className="w-32" value={condition.op} onValueChange={value => onChange({...condition, op: value})} options={OPERATORS[kind].map(([key, title]) => ({value: key, label: title}))}/>}
        {condition.type === 'operators_online' && <Choice ariaLabel="Значение" className="w-24" value={String(condition.value)} onValueChange={value => onChange({...condition, value})} options={[{value: 'yes', label: 'Есть'}, {value: 'no', label: 'Нет'}]}/>}
        {condition.type === 'ab_group' && <Choice ariaLabel="Значение" className="w-24" value={String(condition.value)} onValueChange={value => onChange({...condition, value})} options={[{value: 'A', label: 'A'}, {value: 'B', label: 'B'}]}/>}
        {condition.type === 'weekday' && <Choice ariaLabel="Значение" className="w-40" value={String(condition.value)} onValueChange={value => onChange({...condition, value: Number(value)})} options={WEEKDAYS.map((title, index) => ({value: String(index + 1), label: title}))}/>}
        {kind === 'text' && <Input aria-label="Значение" className="w-64 max-w-full" maxLength={255} value={String(condition.value ?? '')} onChange={e => onChange({...condition, value: e.target.value})}/>}
        {(kind === 'time' || (kind === 'numeric' && condition.type !== 'weekday')) && <Input aria-label="Значение" type="number" min={0} className="w-28" value={Number(condition.value ?? 0)} onChange={e => onChange({...condition, value: Math.max(0, Math.round(Number(e.target.value) || 0))})}/>}
        {unit && <span className="text-muted-foreground text-sm">{unit}</span>}
        <Button type="button" variant="ghost" size="icon" aria-label="Удалить условие" onClick={onRemove}><X/></Button>
    </div>;
}

export function AutoActionsSection({draft, edit, defaultRules}: SectionProps & {defaultRules: Rule[]}) {
    const rules = draft.auto_actions.rules;
    const [open, setOpen] = useState<string | null>(null);
    const patch = (index: number, change: (rule: Rule) => void) => edit(d => {change(d.auto_actions.rules[index]);});
    return <Section title="Автоматические действия" description="Здесь можно задать действия, которые чат выполняет сам, когда посетитель соответствует условиям: пригласить в диалог, собрать контакты в офлайне или попросить подождать. Условия проверяются в браузере посетителя; приглашения не создают сообщений и обращений.">
        <div className="divide-y rounded-lg border">{rules.map((rule, index) => <div key={rule.id}>
            <div className="flex items-center gap-3 p-3"><span className="min-w-0 flex-1 truncate text-sm font-medium">{rule.name}</span>
                <Button type="button" variant="ghost" size="sm" aria-expanded={open === rule.id} onClick={() => setOpen(open === rule.id ? null : rule.id)}><Pencil/>Изменить</Button>
                <Switch aria-label={`Правило «${rule.name}» включено`} checked={rule.enabled} onCheckedChange={value => patch(index, r => {r.enabled = value;})}/></div>
            {open === rule.id && <div className="bg-muted/30 space-y-5 border-t p-4">
                <TextRow label="Название правила" max={100} value={rule.name} onChange={value => patch(index, r => {r.name = value;})}/>
                <div className="flex flex-wrap items-center gap-2 text-sm">Если выполняется
                    <Choice ariaLabel="Логика условий" className="w-28" value={rule.match} onValueChange={value => patch(index, r => {r.match = value as 'all' | 'any';})} options={[{value: 'all', label: 'каждое'}, {value: 'any', label: 'любое'}]}/>из следующих условий:</div>
                <div className="space-y-2">{rule.conditions.map((condition, position) => <ConditionRow key={position} condition={condition} onChange={next => patch(index, r => {r.conditions[position] = next;})} onRemove={() => patch(index, r => {r.conditions.splice(position, 1);})}/>)}
                    {rule.conditions.length < 12 && <Button type="button" variant="outline" size="sm" onClick={() => patch(index, r => {r.conditions.push(defaultCondition('time_on_page'));})}><Plus/>Добавить условие</Button>}
                    {rule.conditions.length === 0 && <p className="text-destructive text-xs">Без условий правило не сработает.</p>}</div>
                <SelectRow label="То будет выполнено следующее действие" value={rule.action.type} options={Object.entries(ACTION_LABELS)} onChange={value => patch(index, r => {r.action.type = value as Rule['action']['type'];})}/>
                {rule.action.type === 'offline_invite' && <TextRow label="Заголовок" max={60} value={rule.action.title} onChange={value => patch(index, r => {r.action.title = value;})}/>}
                {rule.action.type !== 'hide_label' && <TextRow label="Текст" multiline max={500} value={rule.action.text} onChange={value => patch(index, r => {r.action.text = value;})}/>}
                <div className="flex gap-2"><Button type="button" variant="destructive" size="sm" onClick={() => {edit(d => {d.auto_actions.rules.splice(index, 1);}); setOpen(null);}}><Trash2/>Удалить</Button><Button type="button" variant="outline" size="sm" onClick={() => setOpen(null)}>Свернуть</Button></div>
            </div>}</div>)}
            {rules.length === 0 && <p className="text-muted-foreground p-4 text-sm">Действий пока нет.</p>}</div>
        <div className="flex flex-wrap items-center gap-3">
            <Button type="button" disabled={rules.length >= 20} onClick={() => {const id = 'r' + crypto.randomUUID().slice(0, 8); edit(d => {d.auto_actions.rules.push({id, name: 'Новое действие', enabled: true, match: 'all', conditions: [defaultCondition('time_on_page')], action: {type: 'invite_message', title: '', text: 'Здравствуйте! Я могу вам чем-то помочь?'}});}); setOpen(id);}}><Plus/>Добавить действие</Button>
            <Button type="button" variant="link" onClick={() => {edit(d => {d.auto_actions.rules = structuredClone(defaultRules);}); setOpen(null);}}>Вернуть настройки по умолчанию</Button>
        </div>
        <details className="text-sm"><summary className="cursor-pointer font-medium">JSON-структура</summary><pre className="bg-muted mt-2 max-h-72 overflow-auto rounded-lg p-3 text-xs">{JSON.stringify(rules, null, 2)}</pre></details>
    </Section>;
}

export function ContactFormSection({draft, edit}: SectionProps) {
    const form = draft.contact_form;
    const move = (index: number, delta: number) => edit(d => {const fields = d.contact_form.fields; const [item] = fields.splice(index, 1); fields.splice(index + delta, 0, item);});
    return <Section title="Форма контактов" description="Контакты нужны, чтобы продолжить разговор вне чата. Сервер не принимает сообщение без имени, телефона и согласия на обработку персональных данных.">
        <div className="grid gap-3"><Label>Когда запрашивать</Label>
            <RadioGroup value={form.when} onValueChange={value => edit(d => {d.contact_form.when = value as 'before' | 'during';})}>
                <div className="flex items-center gap-2"><RadioGroupItem id="when-during" value="during"/><Label htmlFor="when-during" className="font-normal">В ходе диалога — после первого сообщения</Label></div>
                <div className="flex items-center gap-2"><RadioGroupItem id="when-before" value="before"/><Label htmlFor="when-before" className="font-normal">Перед началом диалога</Label></div>
                <div className="flex items-center gap-2 opacity-60"><RadioGroupItem id="when-never" value="never" disabled/><Label htmlFor="when-never" className="font-normal">Не запрашивать — недоступно: нужна идентификация клиента</Label></div>
                <div className="flex items-center gap-2 opacity-60"><RadioGroupItem id="when-social" value="social" disabled/><Label htmlFor="when-social" className="font-normal">Через соцсети — недоступно: интеграции не подключены</Label></div>
            </RadioGroup></div>
        <Group title="Поля формы">
            <div className="overflow-hidden rounded-lg border"><div className="text-muted-foreground bg-muted/40 grid grid-cols-[2rem_1fr_5rem_6rem_4.5rem] items-center gap-2 px-3 py-2 text-xs"><span/><span>Поле</span><span>Тип</span><span>Обязательно</span><span/></div>
                {form.fields.map((field, index) => {
                    const locked = field.key !== 'email', typeLabel = {name: 'имя', phone: 'телефон', email: 'email'}[field.key];
                    return <div key={field.key} className="grid grid-cols-[2rem_1fr_5rem_6rem_4.5rem] items-center gap-2 border-t px-3 py-2">
                        <Checkbox aria-label={`Показывать поле «${field.label}»`} checked={field.enabled} disabled={locked} onCheckedChange={checked => edit(d => {d.contact_form.fields[index].enabled = checked === true; if (checked !== true) d.contact_form.fields[index].required = false;})}/>
                        <Input aria-label={`Название поля ${typeLabel}`} maxLength={60} value={field.label} onChange={e => edit(d => {d.contact_form.fields[index].label = e.target.value;})}/>
                        <span className="text-muted-foreground text-xs">{typeLabel}</span>
                        <Switch aria-label={`Поле «${field.label}» обязательно`} checked={field.required} disabled={locked || !field.enabled} onCheckedChange={value => edit(d => {d.contact_form.fields[index].required = value;})}/>
                        <span className="flex"><Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Поднять поле ${typeLabel}`} disabled={index === 0} onClick={() => move(index, -1)}><ChevronUp/></Button><Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Опустить поле ${typeLabel}`} disabled={index === form.fields.length - 1} onClick={() => move(index, 1)}><ChevronDown/></Button></span>
                    </div>;
                })}</div>
            <p className="text-muted-foreground text-xs">Имя и телефон всегда обязательны. E-mail сохраняется в карточке клиента.</p>
        </Group>
    </Section>;
}

export function ConsentSection({draft, edit}: SectionProps) {
    const personal = draft.consents.personal, mailing = draft.consents.mailing;
    return <Section title="Согласия пользователя" description="Согласия показываются в форме контактов. Юридические тексты согласуйте со своим юристом.">
        <Tabs defaultValue="personal">
            <TabsList><TabsTrigger value="personal">На обработку данных</TabsTrigger><TabsTrigger value="mailing">На рассылку</TabsTrigger></TabsList>
            <TabsContent value="personal" className="mt-6 space-y-6">
                <SwitchRow label="Запрашивать согласие на обработку персональных данных" hint="Обязательно: сервер не принимает контакт без согласия. Отключить нельзя." checked disabled onChange={() => undefined}/>
                <Alert><AlertDescription>Достаточно стандартного соглашения — оно готово к использованию. Можно указать ссылку на собственный документ.</AlertDescription></Alert>
                <SelectRow label="Тип соглашения" value={personal.type} options={[['standard', 'Стандартное'], ['custom', 'Индивидуальное (ссылка на документ)']]} onChange={value => edit(d => {d.consents.personal.type = value as 'standard' | 'custom';})}/>
                {personal.type === 'standard' ? <><TextRow label="Название компании" max={200} placeholder="По умолчанию — название вашей организации" value={personal.company} onChange={value => edit(d => {d.consents.personal.company = value;})}/><TextRow label="Юридический адрес" multiline max={500} value={personal.address} hint="Необязательно. Если не заполнить, в тексте будет название организации." onChange={value => edit(d => {d.consents.personal.address = value;})}/></>
                    : <TextRow label="Ссылка на документ" max={2048} placeholder="https://" value={personal.url ?? ''} hint="Только HTTPS." onChange={value => edit(d => {d.consents.personal.url = value || null;})}/>}
            </TabsContent>
            <TabsContent value="mailing" className="mt-6 space-y-6">
                <SwitchRow label="Запрашивать согласие на рассылку" hint="Добавляет необязательный флажок в форму контактов. Отметка сохраняется в сессии посетителя." checked={mailing.enabled} onChange={value => edit(d => {d.consents.mailing.enabled = value;})}/>
                {mailing.enabled && <TextRow label="Ссылка на текст согласия на рассылку" max={2048} placeholder="https://" value={mailing.url ?? ''} hint="Только HTTPS." onChange={value => edit(d => {d.consents.mailing.url = value || null;})}/>}
            </TabsContent>
        </Tabs>
    </Section>;
}

export function CaptchaSection({draft, edit}: SectionProps) {
    const captcha = draft.captcha;
    return <Section title="Интеграция CAPTCHA" description="Google reCAPTCHA v3 оценивает посетителя от 0,1 до 0,9: чем ниже значение, тем вероятнее бот. Контакт с оценкой ниже порога не принимается, а значит, сообщение не доходит до операторов.">
        <SwitchRow label="Включить CAPTCHA" hint="Проверка выполняется на сервере при отправке контактов." checked={captcha.enabled} onChange={value => edit(d => {d.captcha.enabled = value;})}/>
        <div className={captcha.enabled ? 'space-y-6' : 'pointer-events-none space-y-6 opacity-50'}>
            <TextRow label="Ключ сайта" max={200} value={captcha.site_key} hint={<>Ключ reCAPTCHA v3 из <a className="text-primary underline" href="https://www.google.com/recaptcha/admin" target="_blank" rel="noopener noreferrer">консоли Google</a>. В список доменов ключа добавьте домен этой системы.</>} onChange={value => edit(d => {d.captcha.site_key = value;})}/>
            <TextRow label="Секретный ключ" type="password" max={200} placeholder={captcha.secret_set ? 'Сохранён. Введите новый, чтобы заменить' : ''} value={captcha.secret_key ?? ''} hint="Хранится на сервере в зашифрованном виде и не показывается повторно." onChange={value => edit(d => {d.captcha.secret_key = value;})}/>
            <div className="grid gap-2"><Label htmlFor="captcha-threshold">Оценка</Label><Input id="captcha-threshold" type="number" min={0.1} max={0.9} step={0.1} className="w-32" value={captcha.threshold ?? 0.5} onChange={e => edit(d => {d.captcha.threshold = Math.min(0.9, Math.max(0.1, Math.round((Number(e.target.value) || 0.5) * 10) / 10));})}/><p className="text-muted-foreground text-xs">Минимальная оценка для приёма контакта. Начните с 0,5 и меняйте по статистике спама.</p></div>
        </div>
    </Section>;
}

export function InstallSection({code, origin}: {code: string; origin: string; channel?: string}) {
    const [copied, setCopied] = useState(false);
    const [manual, setManual] = useState(false);
    const steps = ['Скопируйте код виджета', 'Откройте HTML-код вашего сайта', 'Вставьте код виджета перед закрывающим тегом </head> или </body> на каждой странице', 'Сохраните изменения'];
    const platforms: [string, string][] = [
        ['Tilda Publishing', 'Настройки сайта → Ещё → «HTML-код для вставки внутрь BODY». Вставьте код и опубликуйте все страницы.'],
        ['WordPress', 'Добавьте код в footer.php темы перед </body> или используйте плагин для вставки произвольного кода в подвал сайта.'],
        ['1С-Битрикс', 'Вставьте код в шаблон сайта (footer.php) перед </body> через «Настройки → Настройки продукта → Шаблоны сайта».'],
        ['Joomla', 'Добавьте код в index.php активного шаблона перед </body> или через модуль «Произвольный HTML» в позиции подвала.'],
        ['InSales', 'Онлайн-магазин → Дизайн → Редактор шаблонов → layout.liquid: вставьте код перед </body>.'],
        ['Другие платформы', 'Найдите раздел вставки произвольного HTML/JS-кода для всех страниц и добавьте строку перед закрывающим тегом </body>.'],
    ];
    async function copy() {try {await navigator.clipboard.writeText(code); setCopied(true); setManual(false); setTimeout(() => setCopied(false), 2500);} catch {setManual(true);}}
    return <Section title="Установка" description={<>Добавьте код на сайт {origin}. Виджет работает только на разрешённом адресе сайта, а опубликованные настройки применяются без повторной установки.</>}>
        <Tabs defaultValue="html">
            <TabsList><TabsTrigger value="html">Через HTML-код</TabsTrigger><TabsTrigger value="gtm">Через Яндекс Тег-Менеджер</TabsTrigger></TabsList>
            <TabsContent value="html" className="mt-6 space-y-6">
                <div className="grid gap-2"><Label htmlFor="install-code">Код виджета</Label><Textarea id="install-code" aria-label="Код установки" readOnly rows={3} className="font-mono text-xs" value={code}/>
                    <div className="flex flex-wrap items-center gap-3"><Button type="button" onClick={() => void copy()}><Copy/>{copied ? 'Скопировано' : 'Скопировать'}</Button>
                        <a className="text-primary inline-flex items-center gap-1.5 text-sm hover:underline" href={`mailto:?subject=${encodeURIComponent('Установка чата на сайт')}&body=${encodeURIComponent('Добавьте этот код на каждую страницу сайта перед закрывающим тегом </body>:\n\n' + code)}`}><Mail className="size-4"/>Отправить инструкции вебмастеру</a></div>
                    {manual && <p role="alert" className="text-destructive text-xs">Не удалось скопировать автоматически. Выделите код и скопируйте вручную.</p>}</div>
                <ol className="space-y-3">{steps.map((step, index) => <li key={step} className="flex items-start gap-3 text-sm"><span className="bg-primary/10 text-primary grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold">{index + 1}</span><span className="pt-0.5">{step}</span></li>)}</ol>
                <Group title="Читать инструкции по установке кода"><div className="grid gap-2 sm:grid-cols-2">{platforms.map(([name, text]) => <details key={name} className="rounded-lg border p-3 text-sm"><summary className="cursor-pointer font-medium">{name}</summary><p className="text-muted-foreground mt-2 text-xs leading-5">{text}</p></details>)}</div></Group>
            </TabsContent>
            <TabsContent value="gtm" className="mt-6 space-y-4 text-sm">
                <ol className="space-y-2">{['В Яндекс Тег-Менеджере создайте тег типа «HTML».', 'Вставьте в него код виджета (кнопка «Скопировать» на вкладке «Через HTML-код»).', 'Выберите триггер «Просмотр страницы» для всех страниц.', 'Сохраните и опубликуйте версию контейнера.'].map((step, index) => <li key={step} className="flex items-start gap-3"><span className="bg-primary/10 text-primary grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold">{index + 1}</span><span className="pt-0.5">{step}</span></li>)}</ol>
                <p className="text-muted-foreground text-xs leading-5">Если на сайте используется Content Security Policy, разрешите script-src, connect-src и frame-src для {location.origin}.</p>
            </TabsContent>
        </Tabs>
    </Section>;
}
