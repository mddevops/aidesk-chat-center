import {useRef, useState, type RefObject} from 'react';
import {ChevronDown, ChevronUp, Link2, Plus, Trash2} from 'lucide-react';
import {Alert, AlertDescription} from '@/components/ui/alert';
import {Button} from '@/components/ui/button';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover';
import {RadioGroup, RadioGroupItem} from '@/components/ui/radio-group';
import {Switch} from '@/components/ui/switch';
import {Textarea} from '@/components/ui/textarea';
import {renderConsent, safeHref, STANDARD_LINK} from '@/widgets/consent';
import type {ConsentItem} from '@/widgets/types';
import {Group, Section, SwitchRow, TextRow, type Edit, type SectionProps} from './kit';

const MAX_ITEMS = 5;

const TEMPLATES: {title: string; required: boolean; text: string; id?: string}[] = [
    {title: 'Согласие на обработку персональных данных', required: true, text: 'Я даю [согласие](standard) на обработку персональных данных'},
    {title: 'Согласие с политикой конфиденциальности', required: true, text: 'Я согласен с [политикой конфиденциальности](standard)'},
    {title: 'Согласие на рассылку (необязательное)', required: false, text: 'Я хочу получать рекламные и информационные рассылки', id: 'mailing'},
    {title: 'Пустое согласие', required: true, text: ''},
];

const newId = () => 'c' + Math.random().toString(36).slice(2, 9);

/** Checkbox preview exactly as the visitor sees it. */
function Preview({item, standardUrl}: {item: ConsentItem; standardUrl: string}) {
    return <div className="bg-muted/40 flex items-start gap-2 rounded-md border px-3 py-2.5 text-xs leading-5 [&_a]:text-primary [&_a]:pointer-events-none [&_a]:underline">
        <span aria-hidden className="mt-0.5 size-3.5 shrink-0 rounded-[3px] border border-current opacity-60"/>
        <span>{item.text.trim() ? renderConsent(item.text, standardUrl) : <span className="text-muted-foreground">Текст согласия пока пустой</span>}{item.required ? '' : <span className="text-muted-foreground"> (необязательно)</span>}</span>
    </div>;
}

/** «Вставить ссылку»: wraps the selected words of the text as [words](address), like the link button of a content editor. */
function LinkButton({text, field, onChange}: {text: string; field: RefObject<HTMLTextAreaElement | null>; onChange: (value: string) => void}) {
    const [open, setOpen] = useState(false);
    const [label, setLabel] = useState(''), [kind, setKind] = useState<'standard' | 'own'>('standard'), [url, setUrl] = useState('https://');
    const range = useRef<[number, number]>([0, 0]);
    const address = kind === 'standard' ? STANDARD_LINK : url.trim();
    const problem = kind === 'own' && !safeHref(address) ? 'Адрес должен начинаться с https://' : label.trim() === '' ? 'Укажите слова, которые станут ссылкой' : /[[\]()]/.test(label) ? 'В словах ссылки нельзя использовать скобки' : '';
    const prepare = (next: boolean) => {
        if (next) {
            const el = field.current, start = el?.selectionStart ?? text.length, end = el?.selectionEnd ?? text.length;
            range.current = [start, end];
            setLabel(text.slice(start, end).replace(/[[\]()]/g, '').trim());
        }
        setOpen(next);
    };
    const insert = () => {
        if (problem) return;
        const [start, end] = range.current;
        const link = `[${label.trim()}](${address})`;
        const result = text.slice(0, start) + link + text.slice(end);
        onChange(result.slice(0, 400));
        setOpen(false);
    };
    return <Popover open={open} onOpenChange={prepare}>
        <PopoverTrigger asChild><Button type="button" variant="outline" size="sm"><Link2/>Вставить ссылку</Button></PopoverTrigger>
        <PopoverContent align="start" className="w-80 space-y-4">
            <p className="text-muted-foreground text-xs leading-5">Выделите слова в тексте и нажмите кнопку — они станут ссылкой. Или впишите слова здесь.</p>
            <div className="grid gap-2"><Label htmlFor="consent-link-label">Слова-ссылка</Label><Input id="consent-link-label" autoFocus maxLength={120} value={label} placeholder="например, политикой конфиденциальности" onChange={e => setLabel(e.target.value)}/></div>
            <RadioGroup value={kind} onValueChange={value => setKind(value as 'standard' | 'own')} className="gap-3">
                <div className="flex items-start gap-2"><RadioGroupItem id="consent-link-standard" value="standard" className="mt-0.5"/><Label htmlFor="consent-link-standard" className="grid gap-0.5 font-normal"><span>Страница компании</span><span className="text-muted-foreground text-xs">Создаётся автоматически по данным ниже.</span></Label></div>
                <div className="flex items-start gap-2"><RadioGroupItem id="consent-link-own" value="own" className="mt-0.5"/><Label htmlFor="consent-link-own" className="font-normal">Свой документ или страница</Label></div>
            </RadioGroup>
            {kind === 'own' && <div className="grid gap-2"><Label htmlFor="consent-link-url">Адрес</Label><Input id="consent-link-url" inputMode="url" maxLength={2048} value={url} onChange={e => setUrl(e.target.value)}/></div>}
            {problem && <p role="alert" className="text-destructive text-xs">{problem}</p>}
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Отмена</Button><Button type="button" size="sm" disabled={!!problem} onClick={insert}>Вставить</Button></div>
        </PopoverContent>
    </Popover>;
}

function ItemEditor({item, index, count, edit, standardUrl}: {item: ConsentItem; index: number; count: number; edit: Edit; standardUrl: string}) {
    const field = useRef<HTMLTextAreaElement>(null);
    const set = (change: (item: ConsentItem) => void) => edit(d => change(d.consents.items[index]));
    const move = (delta: number) => edit(d => {const [moved] = d.consents.items.splice(index, 1); d.consents.items.splice(index + delta, 0, moved);});
    return <div className="space-y-3 rounded-lg border p-4">
        <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-medium">Согласие {index + 1}</h4>
            <span className="flex"><Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Поднять согласие ${index + 1}`} disabled={index === 0} onClick={() => move(-1)}><ChevronUp/></Button><Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Опустить согласие ${index + 1}`} disabled={index === count - 1} onClick={() => move(1)}><ChevronDown/></Button><Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Удалить согласие ${index + 1}`} onClick={() => edit(d => {d.consents.items.splice(index, 1);})}><Trash2/></Button></span>
        </div>
        <div className="grid gap-2">
            <Label htmlFor={`consent-text-${item.id}`}>Текст</Label>
            <Textarea id={`consent-text-${item.id}`} ref={field} rows={2} maxLength={400} value={item.text} placeholder="Я согласен с политикой конфиденциальности" onChange={e => set(i => {i.text = e.target.value;})}/>
            <div className="flex flex-wrap items-center justify-between gap-2"><LinkButton text={item.text} field={field} onChange={value => set(i => {i.text = value;})}/><span className="text-muted-foreground text-xs">Ссылка в тексте: [слова](https://адрес)</span></div>
        </div>
        <div className="space-y-1.5"><p className="text-muted-foreground text-xs">Так увидит посетитель</p><Preview item={item} standardUrl={standardUrl}/></div>
        <SwitchRow label="Обязательное" hint={item.required ? 'Без отметки продолжить нельзя.' : 'Посетитель может не отмечать.'} checked={item.required} onChange={value => set(i => {i.required = value;})}/>
    </div>;
}

export function ConsentSection({draft, edit}: SectionProps) {
    const consents = draft.consents;
    const standardUrl = '#company-page';
    const add = (template: (typeof TEMPLATES)[number]) => edit(d => {
        const taken = new Set(d.consents.items.map(item => item.id));
        const id = template.id && !taken.has(template.id) ? template.id : newId();
        d.consents.items.push({id, required: template.required, text: template.text});
    });
    const usesStandard = consents.items.some(item => item.text.includes(`](${STANDARD_LINK})`));
    return <Section title="Согласия пользователя" description="Флажки в форме «Представьтесь, пожалуйста». Сколько нужно, с любым текстом и ссылками. Юридические тексты согласуйте со своим юристом.">
        <SwitchRow label="Запрашивать подтверждение" hint="Если выключить, форма контактов покажет только поля без флажков. Согласие посетителя тогда не сохраняется — убедитесь, что это допустимо для вашего сайта." checked={consents.enabled} onChange={value => edit(d => {d.consents.enabled = value;})}/>
        {consents.enabled && <>
            <Group title="Флажки в форме">
                {consents.items.length === 0 && <Alert><AlertDescription>Пока нет ни одного флажка. Добавьте согласие или выключите подтверждение.</AlertDescription></Alert>}
                {consents.items.map((item, index) => <ItemEditor key={item.id} item={item} index={index} count={consents.items.length} edit={edit} standardUrl={standardUrl}/>)}
                {consents.items.length < MAX_ITEMS
                    ? <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="outline"><Plus/>Добавить согласие</Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="start">{TEMPLATES.map(template => <DropdownMenuItem key={template.title} onSelect={() => add(template)}>{template.title}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
                    : <p className="text-muted-foreground text-xs">Максимум {MAX_ITEMS} согласий.</p>}
            </Group>
            <Group title="Страница компании">
                <p className="text-muted-foreground text-xs leading-5">{usesStandard ? 'Ссылки «Страница компании» ведут на готовый текст соглашения. Он называет вашу компанию.' : 'Эти данные нужны, только если в тексте есть ссылка «Страница компании».'}</p>
                <TextRow label="Название компании" max={200} placeholder="По умолчанию — название вашей организации" value={consents.personal.company} onChange={value => edit(d => {d.consents.personal.company = value;})}/>
                <TextRow label="Юридический адрес" multiline max={500} value={consents.personal.address} hint="Необязательно. Если не заполнить, в тексте будет название организации." onChange={value => edit(d => {d.consents.personal.address = value;})}/>
            </Group>
        </>}
    </Section>;
}
