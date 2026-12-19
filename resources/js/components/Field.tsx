import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

export function Field({ label, error, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
    const id = useId();
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Input id={id} aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-error` : undefined} {...props} />
            {error && <p id={`${id}-error`} className="text-xs text-destructive">{error}</p>}
        </div>
    );
}

const EMPTY = '__empty__';
export type ChoiceOption = { value: string; label: ReactNode; disabled?: boolean };

/** shadcn Select with plain string values. An option with an empty value is allowed (Radix itself forbids it). */
export function Choice({ value, onValueChange, options, placeholder, disabled, required, id, ariaLabel, className, size }: {
    value: string; onValueChange: (value: string) => void; options: ChoiceOption[]; placeholder?: string; disabled?: boolean; required?: boolean;
    id?: string; ariaLabel?: string; className?: string; size?: 'sm' | 'default';
}) {
    const hasEmpty = options.some((option) => option.value === '');
    const encode = (item: string) => (item === '' && hasEmpty ? EMPTY : item);
    return (
        <Select value={encode(value)} onValueChange={(next) => onValueChange(next === EMPTY ? '' : next)} disabled={disabled} required={required}>
            <SelectTrigger id={id} aria-label={ariaLabel} size={size} className={cn('w-full', className)}>
                <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
                {options.map((option) => <SelectItem key={option.value} value={encode(option.value)} disabled={option.disabled}>{option.label}</SelectItem>)}
            </SelectContent>
        </Select>
    );
}

export function SelectField({ label, className, ...props }: Omit<Parameters<typeof Choice>[0], 'id' | 'ariaLabel'> & { label: string }) {
    const id = useId();
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Choice id={id} className={className} {...props} />
        </div>
    );
}
export function FormErrors({ errors }: { errors: Record<string, string | undefined> }) {
    const messages = Object.values(errors).filter(Boolean);
    if (!messages.length) return null;
    return (
        <Alert variant="destructive">
            <AlertDescription>{messages.map((message, index) => <p key={index}>{message}</p>)}</AlertDescription>
        </Alert>
    );
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
    const id = useId();
    return (
        <section aria-labelledby={id} className="min-w-0">
            <Card>
                <CardHeader>
                    <h2 id={id} className="leading-none font-semibold">{title}</h2>
                </CardHeader>
                <CardContent className="space-y-5">{children}</CardContent>
            </Card>
        </section>
    );
}
