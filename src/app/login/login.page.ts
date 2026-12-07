import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { IonContent } from '@ionic/angular';

import { AuthService } from '../core/auth/auth.service';

/** The welcome screen: Wely's logo, its pitch, and Auth0's sign-in or sign-up. */
@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonContent],
  templateUrl: 'login.page.html',
  styleUrls: ['login.page.scss'],
})
export class LoginPage {
  readonly auth = inject(AuthService);
  /** Where to come back after signing in. */
  readonly target = input('/tabs/calendar');

  signIn(): void {
    this.auth.login(this.target());
  }

  signUp(): void {
    this.auth.signup(this.target());
  }
}
