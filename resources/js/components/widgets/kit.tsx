import {useId, type ReactNode} from 'react';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Switch} from '@/components/ui/switch';
import {Textarea} from '@/components/ui/textarea';
import {Choice} from '@/components/Field';
import {cn} from '@/lib/utils';
import type {WidgetConfig} from '@/widgets/types';

export type Edit = (change: (draft: WidgetConfig) => void) => void;
export type SectionProps = {draft: WidgetConfig; edit: Edit; busy: boolean};

export function Section({title, description, children}: {title: string; description?: ReactNode; children: ReactNode}) {
    return <div className="space-y-6"><div><h2 className="text-2xl font-semibold tracking-tight">{title}</h2>{description && <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">{description}</p>}</div>{children}</div>;
}
export function Group({title, children}: {title?: string; children: ReactNode}) {
    return <div className="space-y-4">{title && <h3 className="text-sm font-semibold">{title}</h3>}{children}</div>;
}
export function SwitchRow({label, hint, checked, onChange, disabled}: {label: string; hint?: ReactNode; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean}) {
    const id = useId();
    return <div className="flex items-start justify-between gap-4"><div className="grid gap-1"><Label htmlFor={id} className="leading-5">{label}</Label>{hint && <p className="text-muted-foreground text-xs leading-5">{hint}</p>}</div><Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange}/></div>;
}
export function TextRow({label, value, onChange, max, hint, multiline, counter, placeholder, type = 'text', required}: {label: string; value: string; onChange: (value: string) => void; max?: number; hint?: ReactNode; multiline?: boolean; counter?: boolean; placeholder?: string; type?: string; required?: boolean}) {
    const id = useId();
    return <div className="grid gap-2"><Label htmlFor={id}>{label}</Label>
        {multiline ? <Textarea id={id} rows={3} maxLength={max} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)}/> : <Input id={id} type={type} autoComplete={type === 'password' ? 'new-password' : 'off'} data-1p-ignore data-lpignore="true" maxLength={max} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} required={required}/>}
        <div className="text-muted-foreground flex justify-between gap-3 text-xs">{hint ? <span>{hint}</span> : <span/>}{counter && max !== undefined && <span aria-live="off">Осталось {max - value.length}</span>}</div></div>;
}
export function SelectRow({label, value, options, onChange, hint, disabled, ariaLabel}: {label: string; value: string; options: [string, string][]; onChange: (value: string) => void; hint?: ReactNode; disabled?: boolean; ariaLabel?: string}) {
    const id = useId();
    return <div className="grid gap-2"><Label htmlFor={id}>{label}</Label><Choice id={id} ariaLabel={ariaLabel} disabled={disabled} value={value} onValueChange={onChange} options={options.map(([key, title]) => ({value: key, label: title}))}/>{hint && <p className="text-muted-foreground text-xs">{hint}</p>}</div>;
}
