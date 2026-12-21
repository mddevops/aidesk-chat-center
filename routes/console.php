<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('aidesk:dispatch-chat-events')->everyMinute()->withoutOverlapping();

Schedule::command('aidesk:route-pending')->everyMinute()->withoutOverlapping();

Schedule::command('aidesk:close-idle')->everyTenMinutes()->withoutOverlapping();

Schedule::command('aidesk:prune-visitors')->dailyAt('03:30')->withoutOverlapping();

Schedule::command('aidesk:geoip-update')->monthlyOn(3, '04:00')->withoutOverlapping();
