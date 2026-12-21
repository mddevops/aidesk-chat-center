<?php

namespace App\Http\Controllers\Chat;

use App\Http\Controllers\Controller;
use App\Models\QuickReplyButton;
use App\Models\QuickReplyGroup;
use App\Tenancy\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Quick replies have two scopes. Personal groups belong to one operator.
 * Shared groups are created by an administrator and appear for every operator of the company;
 * operators can insert them but cannot rename, reorder, edit or delete them.
 */
class QuickReplyController extends Controller
{
    private const MAX_GROUPS = 30;

    private const MAX_BUTTONS = 200;

    public function index(Request $request)
    {
        Gate::authorize('chat.reply');

        return response()->json(['data' => $this->payload($request)]);
    }

    public function storeGroup(Request $request)
    {
        Gate::authorize('chat.reply');
        $user = $request->user();
        $data = $request->validate(['name' => ['required', 'string', 'max:40'], 'shared' => ['sometimes', 'boolean']]);
        $shared = (bool) ($data['shared'] ?? false);
        if ($shared) {
            Gate::authorize('team.manage');
        }
        $name = trim($data['name']);
        $group = DB::transaction(function () use ($user, $name, $shared) {
            $user->newQuery()->whereKey($user->id)->lockForUpdate()->first();
            abort_if($this->scope($user->id, $shared)->count() >= self::MAX_GROUPS, 422, 'Достигнут лимит групп.');
            abort_if($this->scope($user->id, $shared)->where('name', $name)->exists(), 422, 'Группа с таким названием уже есть.');
            $group = new QuickReplyGroup(['name' => $name, 'shared' => $shared, 'position' => (int) $this->scope($user->id, $shared)->max('position') + 1]);
            $group->user_id = $user->id;
            $group->save();

            return $group;
        });

        return response()->json(['data' => $this->groupPayload($request, $group->load('buttons'))], 201);
    }

    public function updateGroup(Request $request, QuickReplyGroup $group)
    {
        $this->editable($request, $group);
        $data = $request->validate(['name' => ['required', 'string', 'max:40']]);
        $name = trim($data['name']);
        abort_if($this->scope($request->user()->id, $group->shared)->where('name', $name)->whereKeyNot($group->id)->exists(), 422, 'Группа с таким названием уже есть.');
        $group->update(['name' => $name]);

        return response()->json(['data' => $this->groupPayload($request, $group->load('buttons'))]);
    }

    public function destroyGroup(Request $request, QuickReplyGroup $group)
    {
        $this->editable($request, $group);
        DB::transaction(function () use ($group) {
            QuickReplyButton::where('group_id', $group->id)->delete();
            $group->delete();
        });

        return response()->noContent();
    }

    public function orderGroups(Request $request)
    {
        Gate::authorize('chat.reply');
        $data = $request->validate(['ids' => ['required', 'array', 'max:'.self::MAX_GROUPS], 'ids.*' => ['integer', 'distinct'], 'shared' => ['sometimes', 'boolean']]);
        $shared = (bool) ($data['shared'] ?? false);
        if ($shared) {
            Gate::authorize('team.manage');
        }
        DB::transaction(function () use ($request, $data, $shared) {
            $owned = $this->scope($request->user()->id, $shared)->lockForUpdate()->pluck('id')->all();
            abort_unless(count(array_diff($data['ids'], $owned)) === 0, 404);
            foreach (array_values($data['ids']) as $position => $id) {
                QuickReplyGroup::whereKey($id)->update(['position' => $position]);
            }
        });

        return response()->json(['data' => $this->payload($request)]);
    }

    public function storeButton(Request $request)
    {
        Gate::authorize('chat.reply');
        $data = $request->validate($this->buttonRules());
        $group = QuickReplyGroup::findOrFail($data['group_id']);
        $this->editable($request, $group);
        $button = DB::transaction(function () use ($request, $data, $group) {
            QuickReplyGroup::whereKey($group->id)->lockForUpdate()->first();
            abort_if($this->buttonScope($request->user()->id, $group->shared)->count() >= self::MAX_BUTTONS, 422, 'Достигнут лимит кнопок.');
            $button = new QuickReplyButton(['title' => trim($data['title']), 'body' => trim($data['body']), 'shared' => $group->shared, 'position' => (int) QuickReplyButton::where('group_id', $group->id)->max('position') + 1]);
            $button->user_id = $request->user()->id;
            $button->group_id = $group->id;
            $button->save();

            return $button;
        });

        return response()->json(['data' => $this->buttonPayload($button)], 201);
    }

    public function updateButton(Request $request, QuickReplyButton $button)
    {
        $this->editable($request, $button);
        $data = $request->validate(['title' => ['required', 'string', 'max:60'], 'body' => ['required', 'string', 'max:10000']]);
        $button->update(['title' => trim($data['title']), 'body' => trim($data['body'])]);

        return response()->json(['data' => $this->buttonPayload($button)]);
    }

    public function destroyButton(Request $request, QuickReplyButton $button)
    {
        $this->editable($request, $button);
        $button->delete();

        return response()->noContent();
    }

    /** Places the given buttons into a group in the given order. A button cannot move between a personal group and a shared one. */
    public function orderButtons(Request $request)
    {
        Gate::authorize('chat.reply');
        $data = $request->validate(['group_id' => ['required', 'integer'], 'ids' => ['present', 'array', 'max:'.self::MAX_BUTTONS], 'ids.*' => ['integer', 'distinct']]);
        DB::transaction(function () use ($request, $data) {
            $group = QuickReplyGroup::whereKey($data['group_id'])->lockForUpdate()->firstOrFail();
            $this->editable($request, $group);
            $owned = $this->buttonScope($request->user()->id, $group->shared)->lockForUpdate()->pluck('id')->all();
            abort_unless(count(array_diff($data['ids'], $owned)) === 0, 404);
            foreach (array_values($data['ids']) as $position => $id) {
                $button = QuickReplyButton::findOrFail($id);
                $button->group_id = $group->id;
                $button->position = $position;
                $button->save();
            }
        });

        return response()->json(['data' => $this->payload($request)]);
    }

    private function editable(Request $request, QuickReplyGroup|QuickReplyButton $model): void
    {
        Gate::authorize('chat.reply');
        abort_unless((int) $model->organization_id === app(TenantContext::class)->id(), 404);
        if ($model->shared) {
            abort_unless($request->user()->hasPermission('team.manage'), 403, 'Общие быстрые ответы меняет администратор.');

            return;
        }
        abort_unless((int) $model->user_id === (int) $request->user()->id, 404);
    }

    private function scope(int $userId, bool $shared): Builder
    {
        return $shared
            ? QuickReplyGroup::where('shared', true)
            : QuickReplyGroup::where('shared', false)->where('user_id', $userId);
    }

    private function buttonScope(int $userId, bool $shared): Builder
    {
        return $shared
            ? QuickReplyButton::where('shared', true)
            : QuickReplyButton::where('shared', false)->where('user_id', $userId);
    }

    private function buttonRules(): array
    {
        return ['group_id' => ['required', 'integer'], 'title' => ['required', 'string', 'max:60'], 'body' => ['required', 'string', 'max:10000']];
    }

    private function payload(Request $request): array
    {
        $userId = $request->user()->id;

        return QuickReplyGroup::with('buttons')
            ->where(fn (Builder $query) => $query->where('shared', true)->orWhere(fn (Builder $personal) => $personal->where('shared', false)->where('user_id', $userId)))
            ->orderByDesc('shared')->orderBy('position')->orderBy('id')->get()
            ->map(fn ($group) => $this->groupPayload($request, $group))->all();
    }

    private function groupPayload(Request $request, QuickReplyGroup $group): array
    {
        $editable = $group->shared ? $request->user()->hasPermission('team.manage') : (int) $group->user_id === (int) $request->user()->id;

        return ['id' => $group->id, 'name' => $group->name, 'shared' => (bool) $group->shared, 'editable' => $editable, 'buttons' => $group->buttons->map(fn ($button) => $this->buttonPayload($button))->all()];
    }

    private function buttonPayload(QuickReplyButton $button): array
    {
        return ['id' => $button->id, 'group_id' => $button->group_id, 'title' => $button->title, 'body' => $button->body, 'shared' => (bool) $button->shared];
    }
}
