<?php

use App\Http\Controllers\Chat\OperatorController;
use App\Http\Controllers\Chat\ParticipationController;
use App\Http\Controllers\Chat\QuickReplyController;
use App\Http\Controllers\Chat\RoutingController;
use App\Http\Controllers\Chat\VisitorsController;
use App\Http\Controllers\Chat\WorkflowController;
use Illuminate\Support\Facades\Route;

Route::prefix('api/v1')->middleware(['auth', 'tenant', 'throttle:operator-api'])->group(function () {
    Route::get('/visitors', [VisitorsController::class, 'index']);
    Route::get('/routing', [RoutingController::class, 'index']);
    Route::put('/routing/channels/{channel}', [RoutingController::class, 'rule']);
    Route::put('/routing/operators/{userId}', [RoutingController::class, 'profile']);
    Route::get('/availability', [RoutingController::class, 'presence']);
    Route::post('/availability', [RoutingController::class, 'heartbeat']);
    Route::get('/quick-replies', [WorkflowController::class, 'replies']);
    Route::post('/quick-replies', [WorkflowController::class, 'storeReply']);
    Route::patch('/quick-replies/{quickReply}', [WorkflowController::class, 'updateReply']);
    Route::get('/quick-reply-groups', [QuickReplyController::class, 'index']);
    Route::post('/quick-reply-groups', [QuickReplyController::class, 'storeGroup']);
    Route::put('/quick-reply-groups/order', [QuickReplyController::class, 'orderGroups']);
    Route::patch('/quick-reply-groups/{group}', [QuickReplyController::class, 'updateGroup']);
    Route::delete('/quick-reply-groups/{group}', [QuickReplyController::class, 'destroyGroup']);
    Route::post('/quick-reply-buttons', [QuickReplyController::class, 'storeButton']);
    Route::put('/quick-reply-buttons/order', [QuickReplyController::class, 'orderButtons']);
    Route::patch('/quick-reply-buttons/{button}', [QuickReplyController::class, 'updateButton']);
    Route::delete('/quick-reply-buttons/{button}', [QuickReplyController::class, 'destroyButton']);
    Route::get('/team', [ParticipationController::class, 'team']);
    Route::put('/conversations/{conversation}/pin', [ParticipationController::class, 'pin']);
    Route::delete('/conversations/{conversation}/pin', [ParticipationController::class, 'unpin']);
    Route::post('/conversations/{conversation}/invite', [ParticipationController::class, 'invite']);
    Route::post('/conversations/{conversation}/leave', [ParticipationController::class, 'leave']);
    Route::post('/conversations/{conversation}/spam', [ParticipationController::class, 'spam']);
    Route::get('/conversations/{conversation}/activities', [WorkflowController::class, 'activities']);
    foreach (['accept', 'assign', 'transition'] as $operation) {
        Route::post('/conversations/{conversation}/'.$operation, [WorkflowController::class, 'change'])->name($operation);
    }
    Route::get('/channels', [OperatorController::class, 'channels']);
    Route::post('/channels', [OperatorController::class, 'storeChannel']);
    Route::get('/conversations', [OperatorController::class, 'index']);
    Route::get('/conversations/counts', [OperatorController::class, 'counts']);
    Route::get('/conversations/{conversation}', [OperatorController::class, 'show']);
    Route::get('/conversations/{conversation}/messages', [OperatorController::class, 'messages']);
    Route::post('/conversations/{conversation}/messages', [OperatorController::class, 'send']);
    Route::patch('/conversations/{conversation}/contact', [OperatorController::class, 'contact']);
    Route::post('/conversations/{conversation}/read', [OperatorController::class, 'read']);
    Route::post('/attachments', [OperatorController::class, 'upload'])->middleware('throttle:chat-uploads');
    Route::get('/attachments/{attachment}', [OperatorController::class, 'download']);
});
