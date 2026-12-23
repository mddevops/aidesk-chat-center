import { Head, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ThemeToggle } from '@/components/ThemeToggle';
import { AuthSplitLayout } from '@/layouts/auth-split-layout';

export default function Login() {
    const form = useForm({ email: '', password: '', remember: false });
    const errors = Object.values(form.errors).filter(Boolean);
    return (
        <>
            <Head title="Вход" />
            <div className="absolute top-4 right-4 z-10">
                <ThemeToggle />
            </div>
            <AuthSplitLayout title="Вход в аккаунт" description="Введите электронную почту и пароль, чтобы войти">
                <form
                    className="flex flex-col gap-6"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post('/login', { onFinish: () => form.reset('password') });
                    }}
                >
                    {errors.length > 0 && (
                        <Alert variant="destructive">
                            <AlertDescription>{errors.map((message) => <p key={message}>{message}</p>)}</AlertDescription>
                        </Alert>
                    )}
                    <div className="grid gap-6">
                        <div className="grid gap-2">
                            <Label htmlFor="email">Электронная почта</Label>
                            <Input id="email" type="email" name="email" required autoFocus autoComplete="email" placeholder="email@example.com" value={form.data.email} aria-invalid={Boolean(form.errors.email)} onChange={(event) => form.setData('email', event.target.value)} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="password">Пароль</Label>
                            <Input id="password" type="password" name="password" required autoComplete="current-password" placeholder="Пароль" value={form.data.password} aria-invalid={Boolean(form.errors.password)} onChange={(event) => form.setData('password', event.target.value)} />
                        </div>
                        <div className="flex items-center gap-2">
                            <Checkbox id="remember" checked={form.data.remember} onCheckedChange={(value) => form.setData('remember', value === true)} />
                            <Label htmlFor="remember" className="font-normal">Запомнить меня</Label>
                        </div>
                        <Button type="submit" className="mt-4 w-full" disabled={form.processing}>
                            {form.processing ? 'Входим…' : 'Войти'}
                        </Button>
                    </div>
                    <p className="text-muted-foreground text-center text-sm">Доступ предоставляет администратор вашей организации.</p>
                </form>
            </AuthSplitLayout>
        </>
    );
}
