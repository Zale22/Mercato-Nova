import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { getApiErrorMessage } from '../../utils/api-error';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="auth-shell">
      <div class="auth-copy">
        <p class="eyebrow">Nuovo accesso</p>
        <h2>Crea il tuo profilo e inizia a esplorare il catalogo.</h2>
        <p>
          La registrazione crea un account con ruolo <strong>user</strong>, pronto per il catalogo, il profilo e
          le esperienze personali del sito, dopo la verifica tramite codice email.
        </p>
        <div class="benefits">
          <span>Profilo personale</span>
          <span>Codice di verifica</span>
          <span>Registrazione su MySQL</span>
        </div>
      </div>

      <div class="auth-card">
        <div class="card-heading">
          <span class="card-kicker">Primo ingresso</span>
          <h3>Registrati</h3>
          <p>Compila i dati essenziali per creare il tuo account e ricevere il codice di attivazione.</p>
        </div>
        <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" novalidate>
          <div class="form-grid">
            <div class="form-group">
              <label>Username</label>
              <input type="text" formControlName="username" placeholder="Minimo 3 caratteri">
            </div>
            <div class="form-group">
              <label>Email</label>
              <input type="text" formControlName="email" placeholder="es. nome@example.com">
            </div>
          </div>
          <div class="form-group">
            <label>Password</label>
            <input type="password" formControlName="password" placeholder="Minimo 6 caratteri">
          </div>
          <button type="submit" [disabled]="registerForm.invalid || submitting">
            {{ submitting ? 'Invio codice...' : 'Registrati' }}
          </button>
        </form>
        <p class="switch-link">Hai gia un account? <a routerLink="/login">Accedi qui</a></p>
        <div *ngIf="error" class="message error">{{ error }}</div>
        <div *ngIf="success" class="message success">{{ success }}</div>
      </div>
    </section>
  `,
  styles: [`
    .auth-shell {
      display: grid;
      grid-template-columns: minmax(0, 0.95fr) minmax(320px, 1.05fr);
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
        radial-gradient(circle at top left, rgba(255, 255, 255, 0.2), transparent 28%),
        linear-gradient(155deg, #9a3412, #c2410c 48%, #ea580c);
      color: #fff7ed;
      display: grid;
      gap: 1rem;
      align-content: center;
      min-height: 420px;
    }
    .eyebrow {
      margin: 0 0 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.16em;
      font-size: 0.78rem;
      color: #ffedd5;
      font-weight: 700;
    }
    .auth-copy h2 {
      margin: 0 0 1rem;
      font-size: clamp(2rem, 4vw, 3.2rem);
      line-height: 0.98;
      font-family: Georgia, 'Times New Roman', serif;
    }
    .auth-copy p:last-child {
      margin: 0;
      max-width: 34ch;
      line-height: 1.7;
      color: rgba(255, 247, 237, 0.86);
    }
    .benefits {
      display: flex;
      flex-wrap: wrap;
      gap: 0.65rem;
      margin-top: 0.35rem;
    }
    .benefits span {
      padding: 0.65rem 0.95rem;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.14);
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
    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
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
      background: linear-gradient(135deg, #1f2937, #334155);
      color: white;
      border: none;
      border-radius: 999px;
      cursor: pointer;
      font-weight: 700;
    }
    button:disabled {
      background: #94a3b8;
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
    .success {
      background: #f0fdf4;
      color: #15803d;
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
      .form-grid {
        grid-template-columns: 1fr;
      }
      .benefits {
        gap: 0.5rem;
      }
    }
  `]
})
export class RegisterComponent {
  registerForm = this.fb.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });
  error: string | null = null;
  success: string | null = null;
  submitting = false;

  constructor(private fb: FormBuilder, private auth: AuthService, private router: Router) {}

  onSubmit() {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.submitting = true;
    const { username, email, password } = this.registerForm.value;
    this.auth.register(username!, email!, password!).subscribe({
      next: (response) => {
        this.submitting = false;
        this.error = null;
        this.success = response.message;
        this.router.navigate(['/verify-email'], {
          queryParams: { email: response.email },
          state: { devCode: response.devCode || null }
        });
      },
      error: (err) => {
        this.submitting = false;
        this.success = null;
        this.error = getApiErrorMessage(err, 'Errore durante la registrazione');
      }
    });
  }
}
