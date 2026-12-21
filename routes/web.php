<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\AvatarController;
use App\Http\Controllers\Chat\InboxController;
use App\Http\Controllers\Chat\RoutingController;
use App\Http\Controllers\Chat\VisitorsController;
use App\Http\Controllers\OrganizationController;
use App\Http\Controllers\PlatformController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\Widgets\ChannelsController;
use App\Http\Controllers\Widgets\WidgetController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/inbox', InboxController::class)->middleware(['auth', 'tenant'])->name('inbox');
Route::get('/visitors', [VisitorsController::class, 'page'])->middleware(['auth', 'tenant'])->name('visitors');
Route::get('/', fn () => redirect(auth()->check() ? (auth()->user()->isPlatformAdmin() ? '/platform' : '/inbox') : '/login'))->name('home');
Route::middleware(['auth', 'platform'])->prefix('platform')->group(function () {
    Route::get('/', [PlatformController::class, 'index'])->name('platform');
    Route::post('/organizations', [PlatformController::class, 'store']);
});
Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'create'])->name('login');
    Route::post('/login', [AuthController::class, 'store'])->middleware('throttle:login');
});
Route::post('/logout', [AuthController::class, 'destroy'])->middleware('auth')->name('logout');
Route::get('/avatars/{user}/public', [AvatarController::class, 'publicShow'])->middleware(['signed:relative', 'throttle:120,1'])->whereNumber('user')->name('avatars.public');
Route::get('/avatars/{user}', [AvatarController::class, 'show'])->middleware(['auth', 'tenant'])->whereNumber('user')->name('avatars.show');
Route::middleware(['auth', 'tenant'])->prefix('settings')->group(function () {
    Route::post('/profile/avatar', [AvatarController::class, 'store']);
    Route::patch('/profile/avatar', [AvatarController::class, 'update']);
    Route::delete('/profile/avatar', [AvatarController::class, 'destroy']);
    Route::get('/profile', [ProfileController::class, 'show'])->name('settings.profile');
    Route::patch('/profile', [ProfileController::class, 'update']);
    Route::put('/profile/password', [ProfileController::class, 'password']);
    Route::get('/app', fn () => Inertia::render('Settings/App'))->name('settings.app');
    Route::get('/organization', [OrganizationController::class, 'index'])->name('settings.organization');
    Route::patch('/organization', [OrganizationController::class, 'update']);
    Route::post('/showrooms', [OrganizationController::class, 'storeShowroom']);
    Route::patch('/showrooms/{showroom}', [OrganizationController::class, 'updateShowroom']);
    Route::post('/departments', [OrganizationController::class, 'storeDepartment']);
    Route::patch('/departments/{department}', [OrganizationController::class, 'updateDepartment']);
    Route::post('/sites', [OrganizationController::class, 'storeSite']);
    Route::patch('/sites/{site}', [OrganizationController::class, 'updateSite']);
    Route::post('/members', [OrganizationController::class, 'storeMember']);
    Route::patch('/members/{member}', [OrganizationController::class, 'updateMember']);
});

require __DIR__.'/operator.php';

Route::middleware(['auth', 'tenant'])->group(function () {
    Route::get('/settings/channels', [ChannelsController::class, 'page'])->name('settings.channels');
    Route::get('/settings/messenger', [WidgetController::class, 'index'])->name('settings.messenger');
    Route::prefix('api/v1/widgets')->group(function () {
        Route::post('/sites/{site}', [WidgetController::class, 'create']);
        Route::get('/{widget}', [WidgetController::class, 'show']);
        Route::put('/{widget}', [WidgetController::class, 'save']);
        Route::post('/{widget}/publish', [WidgetController::class, 'publish']);
    });
});

Route::get('/settings/routing', [RoutingController::class, 'page'])->middleware(['auth', 'tenant'])->name('settings.routing');
