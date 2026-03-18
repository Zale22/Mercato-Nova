import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { AuthService } from '../../services/auth.service';
import { getApiErrorMessage } from '../../utils/api-error';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="checkout" *ngIf="cart.items().length; else emptyState">
      <form [formGroup]="checkoutForm" (ngSubmit)="submit()" class="card form-card" novalidate>
        <p class="eyebrow">Checkout mock</p>
        <h2>Conferma i dati del tuo ordine</h2>
        <p class="timer-note">Tempo residuo carrello: {{ cart.formatRemainingTime() }}</p>
        <p *ngIf="formError" class="error">{{ formError }}</p>

        <div class="grid">
          <label>
            Nome e cognome
            <input type="text" formControlName="customerName">
            <small *ngIf="isInvalid('customerName')">Inserisci almeno 3 caratteri.</small>
          </label>
          <label>
            Email
            <input type="email" formControlName="email">
            <small *ngIf="isInvalid('email')">Inserisci un indirizzo email valido.</small>
          </label>
          <label>
            Indirizzo
            <input type="text" formControlName="address">
            <small *ngIf="isInvalid('address')">Inserisci almeno 5 caratteri.</small>
          </label>
          <label>
            Citta
            <input type="text" formControlName="city">
            <small *ngIf="isInvalid('city')">Inserisci almeno 2 caratteri.</small>
          </label>
          <label>
            CAP
            <input type="text" formControlName="zipCode">
            <small *ngIf="isInvalid('zipCode')">Inserisci almeno 4 caratteri.</small>
          </label>
          <label>Pagamento
            <select formControlName="paymentMethod">
              <option value="Carta mock">Carta mock</option>
              <option value="Bonifico mock">Bonifico mock</option>
              <option value="Contrassegno mock">Contrassegno mock</option>
            </select>
          </label>
        </div>

        <label>Note<textarea rows="4" formControlName="notes"></textarea></label>
        <button type="submit" [disabled]="submitting">{{ submitting ? 'Conferma in corso...' : 'Conferma acquisto mock' }}</button>
        <p *ngIf="error" class="error">{{ error }}</p>
      </form>

      <aside class="card summary-card">
        <p class="eyebrow">Riepilogo</p>
        <article class="row" *ngFor="let item of cart.items()">
          <span>{{ item.name }} x {{ item.quantity }}</span>
          <strong>{{ item.finalPrice * item.quantity | currency:'EUR' }}</strong>
        </article>
        <div class="total-row">
          <span>Totale</span>
          <strong>{{ cart.total() | currency:'EUR' }}</strong>
        </div>
      </aside>
    </section>

    <ng-template #emptyState>
      <section class="card">
        <p>Il carrello e vuoto o scaduto. Vai al <a routerLink="/products">catalogo</a> prima del checkout.</p>
      </section>
    </ng-template>
  `,
  styles: [`
    .checkout { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(280px, 0.8fr); gap: 1.25rem; }
    .card {
      background: rgba(255,255,255,0.86);
      border: 1px solid rgba(15,23,42,0.08);
      border-radius: 24px;
      padding: 1.25rem;
      box-shadow: 0 18px 40px rgba(15,23,42,0.06);
    }
    .form-card { display: grid; gap: 1rem; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.9rem; }
    label { display: grid; gap: 0.45rem; font-weight: 700; color: #374151; }
    input, textarea, select {
      width: 100%; padding: 0.85rem 1rem; border-radius: 14px; border: 1px solid #d6d3d1; background: #fffdfc;
    }
    button {
      border: none; border-radius: 999px; padding: 0.85rem 1rem; font-weight: 700; cursor: pointer;
      background: linear-gradient(135deg, #166534, #16a34a); color: white;
    }
    .summary-card { display: grid; gap: 0.75rem; align-content: start; }
    .row, .total-row { display: flex; justify-content: space-between; gap: 1rem; }
    .total-row { margin-top: 0.5rem; padding-top: 0.75rem; border-top: 1px solid rgba(15,23,42,0.08); }
    .eyebrow { margin: 0; text-transform: uppercase; letter-spacing: 0.14em; color: #c2410c; font-size: 0.78rem; font-weight: 700; }
    .timer-note { color: #9a3412; font-weight: 700; }
    .error { color: #b91c1c; }
    small { color: #b91c1c; font-weight: 600; }
    h2, p, span, strong { margin: 0; }
    @media (max-width: 900px) { .checkout, .grid { grid-template-columns: 1fr; } }
  `]
})
export class CheckoutComponent {
  private fb = inject(FormBuilder);
  cart = inject(CartService);
  auth = inject(AuthService);
  router = inject(Router);
  error: string | null = null;
  formError: string | null = null;
  submitting = false;

  checkoutForm = this.fb.group({
    customerName: [this.auth.currentUser() || '', [Validators.required, Validators.minLength(3)]],
    email: [this.auth.currentEmail() || '', [Validators.required, Validators.email]],
    address: ['', [Validators.required, Validators.minLength(5)]],
    city: ['', [Validators.required, Validators.minLength(2)]],
    zipCode: ['', [Validators.required, Validators.minLength(4)]],
    paymentMethod: ['Carta mock', [Validators.required]],
    notes: ['']
  });

  isInvalid(controlName: keyof typeof this.checkoutForm.controls): boolean {
    const control = this.checkoutForm.controls[controlName];
    return control.invalid && (control.touched || control.dirty);
  }

  submit(): void {
    this.error = null;
    this.formError = null;

    if (this.checkoutForm.invalid || !this.cart.items().length) {
      this.checkoutForm.markAllAsTouched();
      this.formError = !this.cart.items().length
        ? 'Il carrello e vuoto o scaduto.'
        : 'Controlla i campi obbligatori prima di confermare.';
      return;
    }

    this.submitting = true;
    this.cart.checkout({
      customerName: this.checkoutForm.value.customerName!.trim(),
      email: this.checkoutForm.value.email!.trim(),
      address: this.checkoutForm.value.address!.trim(),
      city: this.checkoutForm.value.city!.trim(),
      zipCode: this.checkoutForm.value.zipCode!.trim(),
      paymentMethod: this.checkoutForm.value.paymentMethod!,
      notes: this.checkoutForm.value.notes?.trim() || ''
    }).subscribe({
      next: () => this.router.navigate(['/checkout-success']),
      error: (err) => {
        this.submitting = false;
        this.error = getApiErrorMessage(err, 'Checkout non riuscito: controlla disponibilita dei prodotti e timer del carrello.');
      }
    });
  }
}
