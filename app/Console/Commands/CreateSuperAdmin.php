<?php

namespace App\Console\Commands;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

class CreateSuperAdmin extends Command
{
    protected $signature = 'aidesk:super-admin {email} {--name=Суперадминистратор}';

    protected $description = 'Создать или обновить пароль суперадминистратора платформы (пароль вводится скрыто)';

    public function handle(): int
    {
        $email = strtolower(trim($this->argument('email')));
        $existing = User::where('email', $email)->first();
        if ($existing && $existing->role !== Role::SuperAdmin) {
            $this->error('Эта почта принадлежит сотруднику компании.');

            return self::FAILURE;
        }
        $data = ['email' => $email, 'name' => $this->option('name'), 'password' => $this->secret('Пароль (минимум 12 символов, буквы и цифры)')];
        $validator = Validator::make($data, ['email' => ['required', 'email'], 'name' => ['required', 'string', 'max:150'], 'password' => ['required', Password::min(12)->letters()->numbers()]]);
        if ($validator->fails()) {
            $this->error($validator->errors()->first());

            return self::FAILURE;
        }
        $user = $existing ?? new User(['email' => $email]);
        $user->name = $existing ? $user->name : $data['name'];
        $user->password = $data['password'];
        $user->organization_id = null;
        $user->role = Role::SuperAdmin;
        $user->is_active = true;
        $user->save();
        $this->info('Суперадминистратор готов. Пароль не выводится и не сохраняется в открытом виде.');

        return self::SUCCESS;
    }
}
