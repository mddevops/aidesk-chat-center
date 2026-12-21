<?php

namespace App\Chat;

use App\Models\Contact;
use App\Models\VisitorSession;
use App\Widgets\WidgetConfiguration;

/** Contact of a visitor who was not asked to introduce themselves ("Не запрашивать" in the contact form settings). */
class AnonymousContact
{
    /** The session must be locked by the caller. Returns the same instance with contact_id set. */
    public static function ensure(VisitorSession $session): VisitorSession
    {
        if ($session->contact_id) {
            return $session;
        }
        $published = WidgetConfiguration::published($session->channel_id);
        if (! $published || $published['contact_form']['when'] !== 'never') {
            throw new ChatException('identity_required', 'Перед сообщением укажите имя, телефон и согласие.', 403);
        }
        $contact = Contact::create(['name' => 'Посетитель', 'phone' => null]);
        $contact->update(['name' => 'Посетитель №'.$contact->id]);
        $session->contact_id = $contact->id;
        $session->save();
        $session->visitor?->update(['contact_id' => $contact->id]);

        return $session;
    }
}
