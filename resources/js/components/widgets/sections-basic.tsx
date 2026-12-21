import {useState} from 'react';
import {Plus, X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Checkbox} from '@/components/ui/checkbox';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {RadioGroup, RadioGroupItem} from '@/components/ui/radio-group';
import {Group, Section, SelectRow, SwitchRow, TextRow, type SectionProps} from './kit';

export type Operator = {id: number; name: string; role: string};
export type Department = {id: number; name: string};

export function OptionsSection({draft, edit, departments}: SectionProps & {departments: Department[]}) {
    return <Section title="Опции" description="Основные настройки канала. Они применяются к виджету после публикации.">
        <TextRow label="Название канала" value={draft.name} max={100} hint="Отображается оператору при получении обращения из этого канала." onChange={value => edit(d => {d.name = value;})}/>
        <SelectRow label="Язык окна чата" value="ru" options={[['ru', 'Русский']]} hint="Интерфейс виджета доступен на русском языке." onChange={() => undefined}/>
        <Group>
            <SwitchRow label="Звуки сообщений в чате на сайте" hint="Короткий сигнал, когда оператор отвечает посетителю." checked={draft.options.sounds} onChange={value => edit(d => {d.options.sounds = value;})}/>
            <SwitchRow label="Не показывать чат, если операторы не в сети" hint="Кнопка чата скрывается, пока нет доступных операторов. Состояние обновляется раз в минуту." checked={draft.options.hide_when_offline} onChange={value => edit(d => {d.options.hide_when_offline = value;})}/>
            <SwitchRow label="Показывать оператора в окне чата" hint="Если операторы в сети, в окне виден один из них: фото, имя (только имя) и подпись, например «Консультант». Фото и имя берутся из профиля сотрудника." checked={draft.options.show_agent !== false} onChange={value => edit(d => {d.options.show_agent = value;})}/>
            <SelectRow label="Завершать диалог без сообщений" value={String(draft.options.auto_close_hours ?? 24)} options={[['0', 'Не завершать автоматически'], ['1', 'Через 1 час'], ['6', 'Через 6 часов'], ['12', 'Через 12 часов'], ['24', 'Через сутки'], ['48', 'Через 2 суток'], ['72', 'Через 3 суток'], ['168', 'Через неделю']]} hint="Если принятый оператором диалог остаётся без сообщений от клиента и оператора, система завершит его. Клиент сможет начать новый диалог, история сохранится. Диалоги в очереди не закрываются." onChange={value => edit(d => {d.options.auto_close_hours = Number(value);})}/>
            <SwitchRow label="Отложенная загрузка" hint="Загружать виджет только после полной загрузки сайта." checked={draft.options.deferred_load} onChange={value => edit(d => {d.options.deferred_load = value;})}/>
            <SwitchRow label="Показывать посетителей сайта в разделе «Посетители»" hint="Виджет передаёт адрес и название страницы, источник перехода и время на сайте, пока посетитель онлайн. Сохраняются IP-адрес и город. Укажите это в политике конфиденциальности и уведомлении о cookie на сайте." checked={draft.options.track_visitors === true} onChange={value => edit(d => {d.options.track_visitors = value;})}/>
        </Group>
        <Group title="Выбор отдела посетителем">
            {departments.length === 0 && <p className="text-muted-foreground text-sm">Отделов пока нет. Создайте их в настройках организации.</p>}
            {departments.map(department => <div key={department.id} className="flex items-center gap-2"><Checkbox id={`department-${department.id}`} checked={draft.department_ids.includes(department.id)} onCheckedChange={checked => edit(d => {d.department_ids = checked === true ? [...d.department_ids, department.id] : d.department_ids.filter(id => id !== department.id);})}/><Label htmlFor={`department-${department.id}`}>{department.name}</Label></div>)}
            <p className="text-muted-foreground text-xs">Не выбирайте отделы, чтобы отправлять обращения в общую очередь.</p>
        </Group>
    </Section>;
}

export function RatingSection({draft, edit}: SectionProps) {
    const r = draft.rating;
    return <Section title="Оценка качества обслуживания" description="Посетитель может оценить работу оператора. Оценка сохраняется в диалоге и видна в карточке клиента.">
        <SwitchRow label="Включить оценку качества обслуживания" checked={r.enabled} onChange={value => edit(d => {d.rating.enabled = value;})}/>
        <div className={r.enabled ? 'space-y-6' : 'pointer-events-none space-y-6 opacity-50'} aria-disabled={!r.enabled}>
            <SelectRow label="Тип оценки" value={String(r.scale)} options={[['2', '2 балла (нравится / не нравится)'], ['3', '3 балла (смайлы)'], ['5', '5 баллов (звёзды)']]} onChange={value => edit(d => {d.rating.scale = Number(value) as 2 | 3 | 5;})}/>
            <div className="grid gap-3"><Label>Логика отображения</Label>
                <RadioGroup value={r.logic} onValueChange={value => edit(d => {d.rating.logic = value as 'messages' | 'resolved';})}>
                    <div className="flex items-center gap-2"><RadioGroupItem id="logic-messages" value="messages"/><Label htmlFor="logic-messages" className="font-normal">После определённого количества сообщений в чате</Label></div>
                    <div className="flex items-center gap-2"><RadioGroupItem id="logic-resolved" value="resolved"/><Label htmlFor="logic-resolved" className="font-normal">После закрытия диалога оператором</Label></div>
                </RadioGroup></div>
            {r.logic === 'messages' && <div className="grid gap-2"><Label htmlFor="rating-after">Количество сообщений, после которых запрашивать отзыв</Label><Input id="rating-after" type="number" min={1} max={100} className="w-32" value={r.after_messages} onChange={e => edit(d => {d.rating.after_messages = Math.min(100, Math.max(1, Number(e.target.value) || 1));})}/></div>}
            <TextRow label="Текст перед отзывом" max={160} counter value={r.text_before} onChange={value => edit(d => {d.rating.text_before = value;})}/>
            <TextRow label="Текст после позитивного отзыва" max={160} counter value={r.text_positive} onChange={value => edit(d => {d.rating.text_positive = value;})}/>
            <TextRow label="Текст после негативного отзыва" max={160} counter value={r.text_negative} onChange={value => edit(d => {d.rating.text_negative = value;})}/>
        </div>
    </Section>;
}

export function OperatorsSection({draft, edit, operators}: SectionProps & {operators: Operator[]}) {
    const selected = draft.operators?.user_ids ?? [];
    const set = (ids: number[]) => edit(d => {d.operators = {user_ids: ids};});
    return <Section title={`Назначить операторов на «${draft.name}»`} description="Выбранные операторы получают обращения из этого канала при автоматическом распределении. Если никого не выбрать, обращения получают все доступные операторы организации. Ручное назначение и передача диалогов работают независимо от этого списка.">
        <div className="flex gap-2"><Button type="button" variant="outline" size="sm" onClick={() => set(operators.map(o => o.id))}>Выбрать всех</Button><Button type="button" variant="outline" size="sm" onClick={() => set([])}>Снять выбор</Button></div>
        <div className="divide-y rounded-lg border">{operators.map(operator => <label key={operator.id} className="flex cursor-pointer items-center gap-3 p-3"><span className="bg-primary/10 text-primary grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold">{operator.name.trim()[0]?.toUpperCase()}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{operator.name}</span><span className="text-muted-foreground block text-xs">{operator.role}</span></span><Checkbox aria-label={operator.name} checked={selected.includes(operator.id)} onCheckedChange={checked => set(checked === true ? [...selected, operator.id] : selected.filter(id => id !== operator.id))}/></label>)}
            {operators.length === 0 && <p className="text-muted-foreground p-4 text-sm">В организации нет активных операторов.</p>}</div>
    </Section>;
}

export function ButtonsSection({draft, edit}: SectionProps) {
    const items = draft.buttons.items;
    return <Section title="Кнопки в чате" description="Быстрые фразы, которые посетитель отправляет одним нажатием.">
        <SwitchRow label="Включить кнопки в чате" hint="Кнопки показываются, пока в диалоге нет сообщений. Максимум 3 кнопки, длина фразы — до 31 символа. Нажатие отправляет текст как обычное сообщение в «Входящие»." checked={draft.buttons.enabled} onChange={value => edit(d => {d.buttons.enabled = value;})}/>
        <div className={draft.buttons.enabled ? 'space-y-3' : 'pointer-events-none space-y-3 opacity-50'}>
            {items.map((item, index) => <div key={index} className="flex items-center gap-2"><Input aria-label={`Кнопка ${index + 1}`} maxLength={31} value={item} onChange={e => edit(d => {d.buttons.items[index] = e.target.value;})}/><span className="text-muted-foreground w-10 text-right text-xs">{31 - item.length}</span><Button type="button" variant="ghost" size="icon" aria-label={`Удалить кнопку ${index + 1}`} onClick={() => edit(d => {d.buttons.items.splice(index, 1);})}><X/></Button></div>)}
            {items.length < 3 && <Button type="button" variant="outline" size="sm" onClick={() => edit(d => {d.buttons.items.push('');})}><Plus/>Добавить кнопку</Button>}
        </div>
    </Section>;
}

function EmailList({label, hint, emails, onChange}: {label: string; hint: string; emails: string[]; onChange: (emails: string[]) => void}) {
    const [value, setValue] = useState('');
    const [problem, setProblem] = useState('');
    function add() {
        const email = value.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {setProblem('Введите корректный адрес электронной почты.'); return;}
        if (emails.includes(email)) {setProblem('Этот адрес уже добавлен.'); return;}
        onChange([...emails, email]); setValue(''); setProblem('');
    }
    return <div className="grid gap-2"><Label>{label}</Label>
        {emails.map(email => <div key={email} className="bg-muted flex items-center justify-between gap-2 rounded-md px-3 py-1.5 text-sm"><span className="truncate">{email}</span><Button type="button" variant="ghost" size="icon" className="size-6" aria-label={`Удалить ${email}`} onClick={() => onChange(emails.filter(item => item !== email))}><X/></Button></div>)}
        {emails.length < 5 && <div className="flex gap-2"><Input type="email" aria-label={`${label}: новый адрес`} placeholder="name@example.com" value={value} maxLength={254} onChange={e => {setValue(e.target.value); setProblem('');}} onKeyDown={e => {if (e.key === 'Enter') {e.preventDefault(); add();}}}/><Button type="button" variant="outline" size="icon" aria-label={`${label}: добавить адрес`} onClick={add}><Plus/></Button></div>}
        {problem && <p role="alert" className="text-destructive text-xs">{problem}</p>}<p className="text-muted-foreground text-xs">{hint} Не более 5 адресов.</p></div>;
}

const ZONES: [string, string][] = [['Europe/Kaliningrad', '(GMT+02:00) Калининград'], ['Europe/Moscow', '(GMT+03:00) Москва'], ['Europe/Samara', '(GMT+04:00) Самара'], ['Asia/Yekaterinburg', '(GMT+05:00) Екатеринбург'], ['Asia/Omsk', '(GMT+06:00) Омск'], ['Asia/Krasnoyarsk', '(GMT+07:00) Красноярск'], ['Asia/Irkutsk', '(GMT+08:00) Иркутск'], ['Asia/Yakutsk', '(GMT+09:00) Якутск'], ['Asia/Vladivostok', '(GMT+10:00) Владивосток'], ['Asia/Magadan', '(GMT+11:00) Магадан'], ['Asia/Kamchatka', '(GMT+12:00) Камчатка'], ['UTC', 'UTC']];

export function NotificationsSection({draft, edit}: SectionProps) {
    const n = draft.notifications!;
    return <Section title="Уведомления" description="Письма отправляются сервером организации. Содержимое диалогов получают только указанные адреса.">
        <EmailList label="Email для журналов диалогов и уведомлений" hint="Сюда приходят журналы закрытых диалогов и уведомления о нехватке операторов." emails={n.log_emails} onChange={emails => edit(d => {d.notifications!.log_emails = emails;})}/>
        <EmailList label="Email для офлайн-сообщений" hint="Сюда приходят обращения, оставленные, когда нет операторов в сети." emails={n.offline_emails} onChange={emails => edit(d => {d.notifications!.offline_emails = emails;})}/>
        <SelectRow label="Часовой пояс" value={n.timezone} options={ZONES} hint="Используется для времени в письмах." onChange={value => edit(d => {d.notifications!.timezone = value;})}/>
        <SelectRow label="Куда отправлять журналы диалогов" value={n.send_logs ? 'email' : 'none'} options={[['none', 'Не отправлять'], ['email', 'На email для журналов']]} onChange={value => edit(d => {d.notifications!.send_logs = value === 'email';})}/>
        <div className="grid gap-2"><Label htmlFor="min-online">Уведомлять, если операторов в онлайне меньше…</Label><Input id="min-online" type="number" min={0} max={50} className="w-32" value={n.min_online} onChange={e => edit(d => {d.notifications!.min_online = Math.min(50, Math.max(0, Number(e.target.value) || 0));})}/><p className="text-muted-foreground text-xs">0 — уведомления отключены. Уведомление приходит на адреса для журналов при новом обращении.</p></div>
        <SwitchRow label="Офлайн-сообщения без разметки" hint="Отправлять письма простым текстом." checked={n.offline_plain} onChange={value => edit(d => {d.notifications!.offline_plain = value;})}/>
    </Section>;
}
