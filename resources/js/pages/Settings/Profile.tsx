import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Eye, EyeOff, Trash2, Upload, UserRound } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Field, FormErrors } from '@/components/Field';
import { PageHeader, Section, Toast } from '@/components/settings/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { UserAvatar } from '@/components/UserAvatar';
import { settingsLayout } from '@/layouts/settings-layout';
import type { SharedProps } from '@/lib/types';
import { cn } from '@/lib/utils';

export default function Profile() {
    const { auth, flash, role_label: roleLabel } = usePage<SharedProps & { role_label: string }>().props;
    const user = auth.user!;
    const [toast, setToast] = useState('');
    const closeToast = useCallback(() => setToast(''), []);
    useEffect(() => { if (flash.success) setToast(flash.success); }, [flash.success]);

    return (
        <>
            <Head title="Мой профиль" />
            <ScrollArea className="min-h-0 flex-1">
                <div className="mx-auto w-full max-w-3xl space-y-6 p-5 sm:p-8">
                    <PageHeader icon={UserRound} eyebrow={auth.permissions.includes('directory.manage') || auth.permissions.includes('chat.manage') ? 'Мои' : 'Управление'} title="Мой профиль" description="Имя и фото видят коллеги. Почта — ваш логин для входа." />
                    <ProfileForm key={user.name} />
                    <Section title="Вход в систему" description="Адрес почты используется как логин. Изменить его может владелец аккаунта в списке сотрудников.">
                        <dl className="grid gap-3 text-sm sm:grid-cols-2">
                            <div><dt className="text-muted-foreground text-xs">Почта (логин)</dt><dd className="mt-1 font-medium break-all">{user.email}</dd></div>
                            <div><dt className="text-muted-foreground text-xs">Роль</dt><dd className="mt-1 font-medium">{roleLabel}</dd></div>
                        </dl>
                    </Section>
                    <PasswordForm />
                </div>
            </ScrollArea>
            <Toast message={toast} onClose={closeToast} />
        </>
    );
}

Profile.layout = settingsLayout('Мой профиль');

function ProfileForm() {
    const { auth, presets, gender } = usePage<SharedProps & { gender: 'male' | 'female' | null; presets: { id: string; gender: 'male' | 'female'; url: string }[] }>().props;
    const user = auth.user!;
    const form = useForm({ name: user.name });
    const picker = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [pool, setPool] = useState<'male' | 'female'>(gender ?? 'female');
    const [photoError, setPhotoError] = useState('');
    const send = (action: () => void) => { setBusy(true); setPhotoError(''); action(); };
    const options = { preserveScroll: true, onFinish: () => setBusy(false), onError: (errors: Record<string, string>) => setPhotoError(Object.values(errors)[0] ?? 'Не удалось сохранить фото.') };
    const upload = (file: File | undefined) => {
        if (picker.current) picker.current.value = '';
        if (file) send(() => router.post('/settings/profile/avatar', { photo: file }, { ...options, forceFormData: true }));
    };
    return (
        <>
            <Section title="Имя" description="Так вас видят коллеги в диалогах и в списке сотрудников.">
                <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); form.patch('/settings/profile', { preserveScroll: true }); }}>
                    <div className="max-w-md"><Field label="Ваше имя" required maxLength={150} value={form.data.name} onChange={(event) => form.setData('name', event.target.value)} /></div>
                    {Object.keys(form.errors).length > 0 && <FormErrors errors={form.errors} />}
                    <Button type="submit" disabled={form.processing || !form.isDirty}>Сохранить</Button>
                </form>
            </Section>
            <Section title="Фото" description="Загрузите свою фотографию (JPG, PNG или WebP до 5 МБ) — она обрежется по центру в квадрат. Фото видят только сотрудники вашей организации.">
                <div className="flex flex-wrap items-center gap-5">
                    <UserAvatar user={user} size="lg" />
                    <div className="flex flex-wrap gap-2">
                        <Input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Файл фотографии" className="sr-only" tabIndex={-1} onChange={(event) => upload(event.target.files?.[0])} />
                        <Button type="button" disabled={busy} onClick={() => picker.current?.click()}><Upload />Загрузить фото</Button>
                        {user.avatar_url && <Button type="button" variant="outline" disabled={busy} onClick={() => send(() => router.delete('/settings/profile/avatar', options))}><Trash2 />Удалить фото</Button>}
                    </div>
                </div>
                {photoError && <p role="alert" className="text-destructive mt-3 text-sm">{photoError}</p>}
                {presets.length > 0 && (
                    <fieldset className="mt-6">
                        <legend className="mb-2 text-sm font-medium">Или выберите из шаблонов</legend>
                        <div className="mb-3 flex gap-2" role="group" aria-label="Пол на фото">
                            <Button type="button" size="sm" variant={pool === 'female' ? 'default' : 'outline'} aria-pressed={pool === 'female'} onClick={() => setPool('female')}>Женские</Button>
                            <Button type="button" size="sm" variant={pool === 'male' ? 'default' : 'outline'} aria-pressed={pool === 'male'} onClick={() => setPool('male')}>Мужские</Button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {presets.filter((preset) => preset.gender === pool).map((preset) => (
                                <Button key={preset.id} type="button" variant="ghost" size="icon" disabled={busy} aria-label={`Фото из галереи ${preset.id}`} aria-pressed={user.avatar_url === preset.url} onClick={() => send(() => router.patch('/settings/profile/avatar', { preset: preset.id }, options))} className={cn('size-auto rounded-full p-0.5', user.avatar_url === preset.url && 'ring-primary ring-2')}>
                                    <UserAvatar user={{ id: user.id, name: user.name, avatar_url: preset.url }} size="md" />
                                </Button>
                            ))}
                        </div>
                    </fieldset>
                )}
            </Section>
        </>
    );
}
function PasswordForm() {
    const form = useForm({ current_password: '', password: '', password_confirmation: '' });
    const [visible, setVisible] = useState(false);
    const type = visible ? 'text' : 'password';
    return (
        <Section title="Пароль" description="Не менее 12 символов, с буквами и цифрами. Не используйте пароль от других сервисов.">
            <form className="grid max-w-md gap-4" onSubmit={(event) => { event.preventDefault(); form.put('/settings/profile/password', { preserveScroll: true, onSuccess: () => form.reset() }); }}>
                <Field label="Текущий пароль" type={type} autoComplete="current-password" required value={form.data.current_password} onChange={(event) => form.setData('current_password', event.target.value)} />
                <Field label="Новый пароль" type={type} autoComplete="new-password" required minLength={12} value={form.data.password} onChange={(event) => form.setData('password', event.target.value)} />
                <Field label="Повторите новый пароль" type={type} autoComplete="new-password" required minLength={12} value={form.data.password_confirmation} onChange={(event) => form.setData('password_confirmation', event.target.value)} />
                {Object.keys(form.errors).length > 0 && <FormErrors errors={form.errors} />}
                <div className="flex flex-wrap items-center gap-2">
                    <Button type="submit" disabled={form.processing || !form.data.current_password || !form.data.password}>Изменить пароль</Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setVisible((value) => !value)}>{visible ? <EyeOff /> : <Eye />}{visible ? 'Скрыть' : 'Показать'}</Button>
                </div>
            </form>
        </Section>
    );
}
