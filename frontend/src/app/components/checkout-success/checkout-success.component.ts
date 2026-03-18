import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../../services/cart.service';

@Component({
  selector: 'app-checkout-success',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="success-shell">
      <article class="success-card">
        <p class="eyebrow">Ordine confermato</p>
        <h2>Grazie per l'acquisto</h2>
        <p>Il tuo acquisto mock e stato registrato correttamente e lo stock dei prodotti e stato aggiornato.</p>

        <div class="order-box" *ngIf="latestOrder() as order; else emptyOrder">
          <strong>{{ order.id }}</strong>
          <span>Totale: {{ order.total | currency:'EUR' }}</span>
          <span>Data: {{ order.createdAt | date:'short' }}</span>
        </div>

        <div class="actions">
          <a routerLink="/products">Torna al catalogo</a>
          <a routerLink="/profile">Vedi storico ordini</a>
        </div>
      </article>
    </section>

    <ng-template #emptyOrder>
      <p class="fallback">Nessun ordine recente disponibile.</p>
    </ng-template>
  `,
  styles: [`
    .success-shell {
      min-height: 60vh;
      display: grid;
      place-items: center;
    }
    .success-card {
      width: min(680px, 100%);
      display: grid;
      gap: 1rem;
      padding: 2rem;
      border-radius: 28px;
      background:
        radial-gradient(circle at top left, rgba(187, 247, 208, 0.45), transparent 28%),
        rgba(255, 255, 255, 0.9);
      border: 1px solid rgba(22, 101, 52, 0.12);
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.08);
    }
    .eyebrow {
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 0.16em;
      font-size: 0.78rem;
      color: #15803d;
      font-weight: 700;
    }
    h2, p, strong, span {
      margin: 0;
    }
    h2 {
      font-size: clamp(2rem, 4vw, 3rem);
      color: #111827;
    }
    .order-box {
      display: grid;
      gap: 0.35rem;
      padding: 1rem 1.1rem;
      border-radius: 18px;
      background: #f0fdf4;
      color: #166534;
    }
    .actions {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .actions a {
      display: inline-flex;
      justify-content: center;
      align-items: center;
      padding: 0.85rem 1.1rem;
      border-radius: 999px;
      text-decoration: none;
      font-weight: 700;
      background: linear-gradient(135deg, #166534, #16a34a);
      color: white;
    }
    .actions a:last-child {
      background: linear-gradient(135deg, #475569, #64748b);
    }
    .fallback {
      margin-top: 1rem;
      color: #6b7280;
    }
  `]
})
export class CheckoutSuccessComponent {
  cart = inject(CartService);

  latestOrder() {
    return this.cart.orders()[0] || null;
  }
}
