import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { getApiErrorMessage } from '../../utils/api-error';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="auth-shell">
      <div class="auth-copy">
        <p class="eyebrow">Area personale</p>
        <h2>Rientra nel tuo spazio e continua a navigare il catalogo.</h2>
        <p>Una schermata piu curata, chiara e leggibile per accedere velocemente da desktop o mobile.</p>
        <div class="feature-grid">
          <div class="feature-pill">Accesso rapido</div>
          <div class="feature-pill">Esperienza responsive</div>
          <div class="feature-pill">Profilo sincronizzato</div>
        </div>
      </div>

      <div class="auth-card">
        <div class="card-heading">
          <span class="card-kicker">Bentornato</span>
          <h3>Accedi</h3>
          <p>Inserisci username o email e la tua password.</p>
        </div>
        <form [formGroup]="loginForm" (ngSubmit)="onSubmit()">
          <div class="form-group">
            <label>Email o username</label>
            <input type="text" formControlName="identifier" placeholder="es. alessio oppure admin@example.com">
          </div>
          <div class="form-group">
            <label>Password</label>
            <input type="password" formControlName="password" placeholder="La tua password">
          </div>
          <button type="submit" [disabled]="loginForm.invalid">Accedi</button>
        </form>
        <button *ngIf="pendingVerificationEmail" type="button" class="verify-link" (click)="goToVerification()">
          Verifica email
        </button>
        <p class="switch-link">Non hai un account? <a routerLink="/register">Registrati qui</a></p>
        <div *ngIf="error" class="message error">{{ error }}</div>
      </div>
    </section>
  `,
  styles: [`
    .auth-shell {
      display: grid;
      grid-template-columns: minmax(0, 1.1fr) minmax(300px, 0.9fr);
      gap: 1.5rem;
      align-items: stretch;
    }
    .auth-copy,
    .auth-card {
      padding: 2rem;
      border-radius: 24px;
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.08);
    }
    .auth-copy {
      background:
        radial-gradient(circle at top left, rgba(251, 191, 36, 0.22), transparent 26%),
        linear-gradient(150deg, #111827, #1f2937 55%, #334155);
      color: #f8fafc;
      display: grid;
      gap: 1rem;
      align-content: center;
      min-height: 420px;
    }
    .eyebrow {
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 0.16em;
      font-size: 0.78rem;
      color: #fdba74;
      font-weight: 700;
    }
    .auth-copy h2 {
      margin: 0;
      font-size: clamp(2rem, 4vw, 3.2rem);
      line-height: 0.98;
      font-family: Georgia, 'Times New Roman', serif;
    }
    .auth-copy p {
      margin: 0;
      max-width: 36ch;
      line-height: 1.7;
      color: rgba(248, 250, 252, 0.82);
    }
    .feature-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 0.65rem;
      margin-top: 0.5rem;
    }
    .feature-pill {
      padding: 0.65rem 0.95rem;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.09);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #fff7ed;
      font-weight: 700;
    }
    .auth-card {
      background: rgba(255, 255, 255, 0.84);
      border: 1px solid rgba(15, 23, 42, 0.08);
      backdrop-filter: blur(12px);
    }
    .card-heading {
      margin-bottom: 1.25rem;
    }
    .card-kicker {
      display: inline-block;
      margin-bottom: 0.4rem;
      font-size: 0.82rem;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: #c2410c;
      font-weight: 700;
    }
    .auth-card h3 {
      margin: 0 0 0.35rem;
      font-size: 1.8rem;
      color: #111827;
    }
    .card-heading p {
      margin: 0;
      color: #6b7280;
      line-height: 1.6;
    }
    .form-group {
      margin-bottom: 1rem;
    }
    label {
      display: block;
      margin-bottom: 0.45rem;
      font-size: 0.92rem;
      font-weight: 700;
      color: #374151;
    }
    input {
      width: 100%;
      padding: 0.9rem 1rem;
      border: 1px solid #d6d3d1;
      border-radius: 14px;
      background: #fffdfc;
    }
    input:focus {
      outline: 2px solid rgba(194, 65, 12, 0.2);
      border-color: #c2410c;
    }
    button {
      width: 100%;
      padding: 0.95rem 1rem;
      background: linear-gradient(135deg, #c2410c, #ea580c);
      color: white;
      border: none;
      border-radius: 999px;
      cursor: pointer;
      font-weight: 700;
    }
    button:disabled {
      background: #94a3b8;
    }
    .verify-link {
      margin-top: 0.75rem;
      background: #fff7ed;
      color: #c2410c;
      border: 1px solid #fdba74;
    }
    .switch-link {
      margin: 1rem 0 0;
      color: #6b7280;
    }
    .switch-link a {
      color: #c2410c;
      font-weight: 700;
      text-decoration: none;
    }
    .message {
      margin-top: 1rem;
      padding: 0.85rem 1rem;
      border-radius: 12px;
    }
    .error {
      background: #fef2f2;
      color: #b91c1c;
    }
    @media (max-width: 960px) {
      .auth-shell {
        grid-template-columns: 1fr;
      }
      .auth-copy {
        min-height: auto;
      }
    }
    @media (max-width: 640px) {
      .auth-copy,
      .auth-card {
        padding: 1.25rem;
        border-radius: 18px;
      }
      .feature-grid {
        gap: 0.5rem;
      }
    }
  `]
})
export class LoginComponent {
  loginForm = this.fb.group({
    identifier: ['', [Validators.required]],
    password: ['', [Validators.required]]
  });
  error: string | null = null;
  pendingVerificationEmail: string | null = null;

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    this.pendingVerificationEmail = this.route.snapshot.queryParamMap.get('identifier');
    if (this.pendingVerificationEmail) {
      this.loginForm.patchValue({ identifier: this.pendingVerificationEmail });
    }
  }

  onSubmit() {
    if (this.loginForm.valid) {
      const { identifier, password } = this.loginForm.value;
      const redirectTo = this.route.snapshot.queryParamMap.get('redirectTo') || '/products';
      this.auth.login(identifier!, password!).subscribe({
        next: () => {
          this.pendingVerificationEmail = null;
          this.router.navigateByUrl(redirectTo);
        },
        error: (err) => {
          this.error = getApiErrorMessage(err, 'Errore durante il login');
          this.pendingVerificationEmail = err.error?.code === 'AUTH_EMAIL_NOT_VERIFIED'
            ? err.error?.email || null
            : null;
        }
      });
    }
  }

  goToVerification(): void {
    if (!this.pendingVerificationEmail) {
      return;
    }

    this.router.navigate(['/verify-email'], {
      queryParams: { email: this.pendingVerificationEmail }
    });
  }
}
