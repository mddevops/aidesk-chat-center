<?php

use App\Http\Controllers\Chat\VisitBeaconController;
use App\Http\Controllers\Chat\VisitorController;
use App\Http\Controllers\Widgets\PublicWidgetController;
use App\Http\Controllers\Widgets\VisitorBroadcastController;
use Illuminate\Support\Facades\Route;

Route::prefix('widget/v1/channels/{channelPublicId}')->middleware('widget.channel')->group(function () {
    Route::get('/configuration', [PublicWidgetController::class, 'configuration']);
    Route::get('/frame', [PublicWidgetController::class, 'frame']);
    Route::get('/consent', [PublicWidgetController::class, 'consent']);
    Route::options('/{path?}', fn () => response()->noContent())->where('path', '.*');
    Route::post('/sessions', [VisitorController::class, 'session'])->middleware('throttle:widget-sessions');
    Route::post('/visits', [VisitBeaconController::class, 'store'])->middleware('throttle:widget-visits');
    Route::middleware('visitor.credential')->group(function () {
        Route::post('/broadcasting/auth', VisitorBroadcastController::class)->middleware('throttle:60,1');
        Route::get('/realtime', [VisitorController::class, 'realtime'])->middleware('throttle:widget-read');
        Route::post('/identify', [VisitorController::class, 'identify'])->middleware('throttle:widget-identify');
        Route::get('/conversations/current', [VisitorController::class, 'current'])->middleware('throttle:widget-read');
        Route::get('/conversations/previous', [VisitorController::class, 'previous'])->middleware('throttle:widget-read');
        Route::get('/messages', [VisitorController::class, 'messages'])->middleware('throttle:widget-read');
        Route::post('/messages', [VisitorController::class, 'send'])->middleware('throttle:widget-messages');
        Route::post('/delivered', [VisitorController::class, 'delivered'])->middleware('throttle:widget-receipts');
        Route::post('/read', [VisitorController::class, 'read'])->middleware('throttle:widget-receipts');
        Route::post('/revoke', [VisitorController::class, 'revoke'])->middleware('throttle:widget-receipts');
        Route::post('/rating', [VisitorController::class, 'rate'])->middleware('throttle:30,1');
        Route::post('/attachments', [VisitorController::class, 'upload'])->middleware('throttle:chat-uploads');
        Route::get('/attachments/{attachment}', [VisitorController::class, 'download'])->middleware('throttle:widget-downloads');
    });
});
