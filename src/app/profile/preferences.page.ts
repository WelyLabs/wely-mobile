import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import { AuthService } from '../core/auth/auth.service';
import { ACCOUNT_DELETE_INTENT } from '../models/account.model';
import type { NotificationPreferences } from '../models/notification.model';
import { AccountDeletionService } from '../services/account-deletion.service';
import { NotificationCenterService } from '../services/notification-center.service';
import type { ThemePreference } from '../services/theme.service';
import { ThemeService } from '../services/theme.service';
import { IconComponent } from '../ui/icon.component';
import { PeopleService } from '../ui/people.service';

const THEMES: { value: ThemePreference; label: string; icon: string }[] = [
  { value: 'LIGHT', label: 'Clair', icon: 'light_mode' },
  { value: 'DARK', label: 'Sombre', icon: 'dark_mode' },
  { value: 'SYSTEM', label: 'Système', icon: 'smartphone' },
];

const CATEGORIES: { key: keyof NotificationPreferences; title: string; detail: string }[] = [
  { key: 'calls', title: 'Appels', detail: 'Quand on vous appelle, et les appels manqués.' },
  { key: 'messages', title: 'Messages', detail: 'Les nouveaux messages de vos discussions.' },
  { key: 'events', title: 'Événements', detail: 'Une date fixée ou un événement déplacé.' },
  { key: 'friends', title: 'Amis', detail: "Les demandes d'ami et celles acceptées." },
  {
    key: 'birthdays',
    title: 'Anniversaires',
    detail: 'Les anniversaires de vos amis et les surprises qui se préparent.',
  },
];

const CONSEQUENCES = [
  'Votre profil, votre photo et vos amitiés sont effacés.',
  'Vous quittez vos événements et vos communautés.',
  'Vos messages restent visibles, sous « Utilisateur supprimé ».',
];

/**
 * The account's preferences, as wely-web's page: the theme, the notifications, and deleting the
 * account. A choice applies at once, then is kept with the account; a refused save puts the
 * previous value back and says so.
 */
@Component({
  selector: 'app-preferences',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IconComponent,
    IonSpinner,
    IonTitle,
    IonToggle,
    IonToolbar,
  ],
  templateUrl: 'preferences.page.html',
  styleUrls: ['preferences.page.scss'],
})
export class PreferencesPage implements OnInit {
  readonly theme = inject(ThemeService);
  private readonly center = inject(NotificationCenterService);
  private readonly deletion = inject(AccountDeletionService);
  private readonly auth = inject(AuthService);
  private readonly people = inject(PeopleService);

  /** `?account=delete`: back from the sign-in that confirms a deletion. */
  readonly account = input<string>();

  readonly themes = THEMES;
  readonly categories = CATEGORIES;
  readonly consequences = CONSEQUENCES;
  readonly server = new URL(environment.apiUrl).host;
  readonly themeError = signal('');
  readonly savingTheme = signal(false);
  readonly prefs = signal<NotificationPreferences | null>(null);
  readonly prefsError = signal('');
  readonly deletionAllowed = signal<boolean | null>(null);
  readonly deleting = signal(false);
  readonly typedHandle = signal('');
  readonly deleteError = signal('');
  readonly running = signal(false);
  readonly handle = computed(() => {
    const me = this.people.me();
    return me ? `${me.userName}#${me.hashtag}` : '';
  });
  readonly canDelete = computed(
    () => !!this.handle() && this.typedHandle().trim() === this.handle() && !this.running(),
  );

  async ngOnInit(): Promise<void> {
    this.deleting.set(this.account() === ACCOUNT_DELETE_INTENT);
    try {
      this.prefs.set(await firstValueFrom(this.center.getPreferences()));
    } catch {
      this.prefsError.set("Vos réglages de notifications n'ont pas pu être chargés.");
    }
    this.deletionAllowed.set(await firstValueFrom(this.deletion.eligibility()).catch(() => null));
  }

  async choose(theme: ThemePreference): Promise<void> {
    if (theme === this.theme.preference() || this.savingTheme()) return;
    this.savingTheme.set(true);
    this.themeError.set('');
    try {
      await firstValueFrom(this.theme.choose(theme));
    } catch {
      this.themeError.set("Le thème n'a pas pu être enregistré. Réessayez dans un instant.");
    } finally {
      this.savingTheme.set(false);
    }
  }

  async toggle(key: keyof NotificationPreferences, on: boolean): Promise<void> {
    const old = this.prefs();
    if (!old) return;
    const next = { ...old, [key]: on };
    this.prefs.set(next);
    try {
      await firstValueFrom(this.center.savePreferences(next));
      this.prefsError.set('');
    } catch {
      this.prefs.set(old);
      this.prefsError.set("Ce réglage n'a pas pu être enregistré. Réessayez dans un instant.");
    }
  }

  /** The handle typed, then a fresh sign-in (wely-users wants one under thirty minutes old), then the deletion. */
  async deleteAccount(): Promise<void> {
    if (!this.canDelete()) return;
    if (!this.deletion.authenticationIsFresh()) {
      await this.auth.reauthenticate(
        `/tabs/profile/preferences?account=${ACCOUNT_DELETE_INTENT}`,
        this.people.me()?.email,
      );
      return;
    }
    this.running.set(true);
    this.deleteError.set('');
    const outcome = await this.deletion.confirm();
    this.running.set(false);
    const messages: Record<string, string> = {
      'reauthentication-required': 'Votre confirmation a expiré : reconnectez-vous.',
      protected: 'Le compte de démonstration ne peut pas être supprimé.',
      unavailable: 'La suppression du compte est indisponible pour le moment.',
      failed: "Le compte n'a pas pu être supprimé. Réessayez dans un instant.",
    };
    if (outcome !== 'deleted') this.deleteError.set(messages[outcome]);
  }
}
