<?php

namespace App\Enums;

enum Role: string
{
    /** Platform-level account without an organization: creates companies and their first administrator, sees no company data. */
    case SuperAdmin = 'super_admin';
    case Owner = 'owner';
    case Admin = 'admin';
    case Supervisor = 'supervisor';
    case Operator = 'operator';
    case Analyst = 'analyst';

    public function label(): string
    {
        return match ($this) {
            self::SuperAdmin => 'Суперадминистратор', self::Owner => 'Владелец', self::Admin => 'Администратор',
            self::Supervisor => 'Руководитель', self::Operator => 'Оператор', self::Analyst => 'Аналитик',
        };
    }

    public function permissions(): array
    {
        return match ($this) {
            self::SuperAdmin => ['platform.manage'],
            self::Owner, self::Admin => ['organization.manage', 'team.manage', 'directory.manage', 'chat.manage', 'chat.view', 'chat.reply', 'reports.view', 'visitors.view'],
            self::Supervisor => ['chat.manage', 'chat.view', 'chat.reply', 'reports.view', 'visitors.view'],
            self::Operator => ['chat.view', 'chat.reply'],
            self::Analyst => ['reports.view'],
        };
    }
}
