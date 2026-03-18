import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { getApiErrorMessage } from '../../utils/api-error';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="auth-shell">
      <div class="auth-copy">
        <p class="eyebrow">Verifica account</p>
        <h2>Un ultimo passaggio e il tuo account sara attivo.</h2>
        <p>
          Inserisci il codice ricevuto via email. Finche la verifica non e completata, il login resta bloccato.
        </p>
        <div class="benefits">
          <span>Codice OTP a 6 cifre</span>
          <span>Scadenza rapida</span>
          <span>Reinvio controllato</span>
        </div>
      </div>

      <div class="auth-card">
        <div class="card-heading">
          <span class="card-kicker">Email di verifica</span>
          <h3>Attiva l'account</h3>
          <p>Usa lo stesso indirizzo inserito in registrazione e il codice appena ricevuto.</p>
        </div>

        <form [formGroup]="verifyForm" (ngSubmit)="onSubmit()" novalidate>
          <div class="form-group">
            <label>Email</label>
            <input type="email" formControlName="email" placeholder="nome@example.com">
          </div>
          <div class="form-group">
            <label>Codice</label>
            <input type="text" formControlName="code" maxlength="6" placeholder="123456">
          </div>
          <button type="submit" [disabled]="verifyForm.invalid || submitting">
            {{ submitting ? 'Verifica in corso...' : 'Verifica email' }}
          </button>
        </form>

        <button type="button" class="secondary" (click)="resendCode()" [disabled]="resending || !verifyForm.value.email">
          {{ resending ? 'Invio in corso...' : 'Reinvia codice' }}
        </button>

        <p *ngIf="devCode" class="message info">Codice sviluppo: <strong>{{ devCode }}</strong></p>
        <p *ngIf="success" class="message success">{{ success }}</p>
        <p *ngIf="error" class="message error">{{ error }}</p>
        <p class="switch-link">Hai gia verificato l'account? <a routerLink="/login">Accedi qui</a></p>
      </div>
    </section>
  `,
  styles: [`
    .auth-shell { display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(320px, 1.05fr); gap: 1.5rem; align-items: stretch; }
    .auth-copy, .auth-card { padding: 2rem; border-radius: 24px; box-shadow: 0 24px 60px rgba(15, 23, 42, 0.08); }
    .auth-copy {
      background:
        radial-gradient(circle at top left, rgba(255, 255, 255, 0.18), transparent 28%),
        linear-gradient(145deg, #1d4ed8, #2563eb 52%, #0f766e);
      color: #eff6ff;
      display: grid;
      gap: 1rem;
      align-content: center;
      min-height: 420px;
    }
    .eyebrow { margin: 0 0 0.75rem; text-transform: uppercase; letter-spacing: 0.16em; font-size: 0.78rem; color: #bfdbfe; font-weight: 700; }
    .auth-copy h2 { margin: 0 0 1rem; font-size: clamp(2rem, 4vw, 3.1rem); line-height: 0.98; font-family: Georgia, 'Times New Roman', serif; }
    .auth-copy p:last-of-type { margin: 0; max-width: 34ch; line-height: 1.7; color: rgba(239, 246, 255, 0.88); }
    .benefits { display: flex; flex-wrap: wrap; gap: 0.65rem; margin-top: 0.35rem; }
    .benefits span { padding: 0.65rem 0.95rem; border-radius: 999px; background: rgba(255, 255, 255, 0.12); border: 1px solid rgba(255, 255, 255, 0.14); font-weight: 700; }
    .auth-card { background: rgba(255, 255, 255, 0.9); border: 1px solid rgba(15, 23, 42, 0.08); backdrop-filter: blur(12px); display: grid; gap: 1rem; }
    .card-heading { margin-bottom: 0.25rem; }
    .card-kicker { display: inline-block; margin-bottom: 0.4rem; font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.14em; color: #1d4ed8; font-weight: 700; }
    .auth-card h3 { margin: 0 0 0.35rem; font-size: 1.8rem; color: #111827; }
    .card-heading p, .switch-link { margin: 0; color: #6b7280; line-height: 1.6; }
    .form-group { margin-bottom: 1rem; }
    label { display: block; margin-bottom: 0.45rem; font-size: 0.92rem; font-weight: 700; color: #374151; }
    input { width: 100%; padding: 0.9rem 1rem; border: 1px solid #d6d3d1; border-radius: 14px; background: #fffdfc; }
    input:focus { outline: 2px solid rgba(37, 99, 235, 0.18); border-color: #2563eb; }
    button { width: 100%; padding: 0.95rem 1rem; background: linear-gradient(135deg, #1d4ed8, #0f766e); color: white; border: none; border-radius: 999px; cursor: pointer; font-weight: 700; }
    button:disabled { background: #94a3b8; cursor: not-allowed; }
    .secondary { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
    .message { margin: 0; padding: 0.85rem 1rem; border-radius: 12px; }
    .error { background: #fef2f2; color: #b91c1c; }
    .success { background: #f0fdf4; color: #15803d; }
    .info { background: #eff6ff; color: #1d4ed8; }
    .switch-link a { color: #1d4ed8; font-weight: 700; text-decoration: none; }
    @media (max-width: 960px) {
      .auth-shell { grid-template-columns: 1fr; }
      .auth-copy { min-height: auto; }
    }
    @media (max-width: 640px) {
      .auth-copy, .auth-card { padding: 1.25rem; border-radius: 18px; }
    }
  `]
})
export class VerifyEmailComponent {
  verifyForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    code: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(6)]]
  });
  error: string | null = null;
  success: string | null = null;
  devCode: string | null = null;
  submitting = false;
  resending = false;

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    const email = this.route.snapshot.queryParamMap.get('email') || '';
    this.verifyForm.patchValue({ email });
    this.devCode = history.state?.devCode || null;
  }

  onSubmit(): void {
    if (this.verifyForm.invalid) {
      this.verifyForm.markAllAsTouched();
      return;
    }

    this.submitting = true;
    this.error = null;
    this.success = null;
    const { email, code } = this.verifyForm.getRawValue();

    this.auth.verifyEmail(email!, code!).subscribe({
      next: (response) => {
        this.submitting = false;
        this.devCode = null;
        this.success = response.message;
        setTimeout(() => this.router.navigate(['/login'], { queryParams: { identifier: email } }), 1200);
      },
      error: (err) => {
        this.submitting = false;
        this.error = getApiErrorMessage(err, 'Verifica email non riuscita.');
      }
    });
  }

  resendCode(): void {
    const email = this.verifyForm.value.email?.trim();
    if (!email) {
      this.error = 'Inserisci prima l email da verificare.';
      return;
    }

    this.resending = true;
    this.error = null;
    this.success = null;

    this.auth.resendVerificationCode(email).subscribe({
      next: (response) => {
        this.resending = false;
        this.devCode = response.devCode || null;
        this.success = response.message;
      },
      error: (err) => {
        this.resending = false;
        this.error = getApiErrorMessage(err, 'Invio del codice non riuscito.');
      }
    });
  }
}
