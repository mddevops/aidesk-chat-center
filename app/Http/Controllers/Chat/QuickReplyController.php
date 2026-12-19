<?php

namespace App\Http\Controllers\Chat;

use App\Http\Controllers\Controller;
use App\Models\QuickReplyButton;
use App\Models\QuickReplyGroup;
use App\Tenancy\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** Personal quick replies: every operator edits only their own groups and buttons. */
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
        $data = $request->validate(['name' => ['required', 'string', 'max:40', Rule::unique('quick_reply_groups')->where('user_id', $user->id)]]);
        $group = DB::transaction(function () use ($user, $data) {
            $user->newQuery()->whereKey($user->id)->lockForUpdate()->first();
            abort_if(QuickReplyGroup::where('user_id', $user->id)->count() >= self::MAX_GROUPS, 422, 'Достигнут лимит групп.');
            $group = new QuickReplyGroup(['name' => trim($data['name']), 'position' => (int) QuickReplyGroup::where('user_id', $user->id)->max('position') + 1]);
            $group->user_id = $user->id;
            $group->save();

            return $group;
        });

        return response()->json(['data' => $this->groupPayload($group->load('buttons'))], 201);
    }

    public function updateGroup(Request $request, QuickReplyGroup $group)
    {
        $this->own($request, $group);
        $data = $request->validate(['name' => ['required', 'string', 'max:40', Rule::unique('quick_reply_groups')->where('user_id', $request->user()->id)->ignore($group->id)]]);
        $group->update(['name' => trim($data['name'])]);

        return response()->json(['data' => $this->groupPayload($group->load('buttons'))]);
    }

    public function destroyGroup(Request $request, QuickReplyGroup $group)
    {
        $this->own($request, $group);
        DB::transaction(function () use ($group) {
            QuickReplyButton::where('group_id', $group->id)->delete();
            $group->delete();
        });

        return response()->noContent();
    }

    public function orderGroups(Request $request)
    {
        Gate::authorize('chat.reply');
        $data = $request->validate(['ids' => ['required', 'array', 'max:'.self::MAX_GROUPS], 'ids.*' => ['integer', 'distinct']]);
        DB::transaction(function () use ($request, $data) {
            $owned = QuickReplyGroup::where('user_id', $request->user()->id)->lockForUpdate()->pluck('id')->all();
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
        $this->own($request, $group);
        $button = DB::transaction(function () use ($request, $data, $group) {
            QuickReplyGroup::whereKey($group->id)->lockForUpdate()->first();
            abort_if(QuickReplyButton::where('user_id', $request->user()->id)->count() >= self::MAX_BUTTONS, 422, 'Достигнут лимит кнопок.');
            $button = new QuickReplyButton(['title' => trim($data['title']), 'body' => trim($data['body']), 'position' => (int) QuickReplyButton::where('group_id', $group->id)->max('position') + 1]);
            $button->user_id = $request->user()->id;
            $button->group_id = $group->id;
            $button->save();

            return $button;
        });

        return response()->json(['data' => $this->buttonPayload($button)], 201);
    }

    public function updateButton(Request $request, QuickReplyButton $button)
    {
        $this->own($request, $button);
        $data = $request->validate(['title' => ['required', 'string', 'max:60'], 'body' => ['required', 'string', 'max:10000']]);
        $button->update(['title' => trim($data['title']), 'body' => trim($data['body'])]);

        return response()->json(['data' => $this->buttonPayload($button)]);
    }

    public function destroyButton(Request $request, QuickReplyButton $button)
    {
        $this->own($request, $button);
        $button->delete();

        return response()->noContent();
    }

    /** Places the given buttons into a group in the given order; buttons dragged from another group move here. */
    public function orderButtons(Request $request)
    {
        Gate::authorize('chat.reply');
        $data = $request->validate(['group_id' => ['required', 'integer'], 'ids' => ['present', 'array', 'max:'.self::MAX_BUTTONS], 'ids.*' => ['integer', 'distinct']]);
        DB::transaction(function () use ($request, $data) {
            $group = QuickReplyGroup::whereKey($data['group_id'])->lockForUpdate()->firstOrFail();
            $this->own($request, $group);
            $owned = QuickReplyButton::where('user_id', $request->user()->id)->lockForUpdate()->pluck('id')->all();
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

    private function own(Request $request, QuickReplyGroup|QuickReplyButton $model): void
    {
        Gate::authorize('chat.reply');
        abort_unless((int) $model->user_id === (int) $request->user()->id && (int) $model->organization_id === app(TenantContext::class)->id(), 404);
    }

    private function buttonRules(): array
    {
        return ['group_id' => ['required', 'integer'], 'title' => ['required', 'string', 'max:60'], 'body' => ['required', 'string', 'max:10000']];
    }

    private function payload(Request $request): array
    {
        return QuickReplyGroup::with('buttons')->where('user_id', $request->user()->id)->orderBy('position')->orderBy('id')->get()->map(fn ($group) => $this->groupPayload($group))->all();
    }

    private function groupPayload(QuickReplyGroup $group): array
    {
        return ['id' => $group->id, 'name' => $group->name, 'buttons' => $group->buttons->map(fn ($button) => $this->buttonPayload($button))->all()];
    }

    private function buttonPayload(QuickReplyButton $button): array
    {
        return ['id' => $button->id, 'group_id' => $button->group_id, 'title' => $button->title, 'body' => $button->body];
    }
}
