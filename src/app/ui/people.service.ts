import { Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';

import { DELETED_USER_LABEL } from '../core/ui/deleted-user';
import type { UserWithStatusDTO } from '../models/user.model';
import { SocialService } from '../services/social.service';
import { UserService } from '../services/user.service';

/** Names by user id, for every screen that only has ids — wely-ios' PeopleStore. */
@Injectable({ providedIn: 'root' })
export class PeopleService {
  private readonly social = inject(SocialService);
  private readonly users = inject(UserService);
  private readonly directory = signal(new Map<string, UserWithStatusDTO>());

  readonly me = toSignal(this.users.currentUser$, { initialValue: null });
  readonly myId = computed(() => this.me()?.id ?? null);
  /** Everyone the caller can see, with their relation. */
  readonly all = computed(() => [...this.directory().values()]);

  private loading?: Promise<void>;

  /** Once per session, for screens opened without the tabs (a conversation's link). */
  ensureLoaded(): Promise<void> {
    this.loading ??= this.load().catch(() => (this.loading = undefined));
    return this.loading;
  }

  async load(): Promise<void> {
    const people = await firstValueFrom(this.social.searchUsers());
    this.directory.set(new Map(people.map((p) => [p.userId, p])));
  }

  person(id: string): UserWithStatusDTO | undefined {
    return this.directory().get(id);
  }

  /** « Vous » for the user, their name otherwise. */
  name(id: string | null | undefined): string {
    if (!id) return DELETED_USER_LABEL;
    if (id === this.myId()) return 'Vous';
    return this.directory().get(id)?.userName ?? 'Membre';
  }

  /** Their name, even for the user themselves. */
  plainName(id: string): string {
    if (id === this.myId()) return this.me()?.userName ?? 'Moi';
    return this.directory().get(id)?.userName ?? 'Membre';
  }

  handle(id: string): string {
    const person = id === this.myId() ? this.me() : this.directory().get(id);
    return person?.hashtag ? `${person.userName}#${person.hashtag}` : '';
  }

  friends(): UserWithStatusDTO[] {
    return this.all()
      .filter((p) => p.relationStatus === 'FRIENDS')
      .sort((a, b) => a.userName.localeCompare(b.userName));
  }
}
