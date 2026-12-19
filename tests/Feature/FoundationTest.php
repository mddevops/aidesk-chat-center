<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

it('serves the Russian Inertia application without exposing environment secrets', function () {
    $this->get('/login')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('Auth/Login')
        ->where('appName', config('app.name'))
        ->missing('env')
        ->missing('reverbSecret'));
});

it('provides the framework liveness endpoint', function () {
    $this->get('/up')->assertOk();
});

it('sends the home page to the login form, or to the inbox when already signed in', function () {
    $this->get('/')->assertRedirect('/login');
    $this->actingAs(chatTenant()[1])->get('/')->assertRedirect('/inbox');
});
