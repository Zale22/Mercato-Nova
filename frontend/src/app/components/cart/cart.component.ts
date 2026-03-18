import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="page">
      <div class="page-head">
        <div>
          <p class="eyebrow">Carrello</p>
          <h2>Riepilogo acquisto mock</h2>
          <p *ngIf="cart.itemCount()">Scadenza carrello tra {{ cart.formatRemainingTime() }}</p>
        </div>
        <a routerLink="/products" class="secondary-link">Continua a comprare</a>
      </div>

      <p *ngIf="!cart.items().length" class="empty">Il carrello e vuoto. Aggiungi articoli dal catalogo.</p>
      <p *ngIf="message" class="empty">{{ message }}</p>

      <div class="layout" *ngIf="cart.items().length">
        <section class="card list">
          <article class="item" *ngFor="let item of cart.items()">
            <img [src]="item.image" [alt]="item.name">
            <div class="item-copy">
              <strong>{{ item.name }}</strong>
              <span>{{ item.finalPrice | currency:'EUR' }} x {{ item.quantity }} · stock {{ item.stock }}</span>
              <div class="actions">
                <button type="button" (click)="changeQty(item.productId, item.quantity - 1)">-</button>
                <button type="button" (click)="changeQty(item.productId, item.quantity + 1)">+</button>
                <button type="button" class="danger" (click)="cart.removeProduct(item.productId)">Rimuovi</button>
              </div>
            </div>
          </article>
        </section>

        <aside class="card summary">
          <p class="eyebrow">Totale</p>
          <h3>{{ cart.total() | currency:'EUR' }}</h3>
          <p>{{ cart.itemCount() }} articoli nel carrello</p>
          <button type="button" (click)="goCheckout()">Vai al checkout</button>
          <button type="button" class="secondary" (click)="cart.clearCart()">Svuota carrello</button>
        </aside>
      </div>
    </section>
  `,
  styles: [`
    .page { display: grid; gap: 1.25rem; }
    .page-head, .layout { display: flex; gap: 1rem; justify-content: space-between; align-items: flex-start; }
    .layout { align-items: stretch; }
    .eyebrow { margin: 0 0 0.35rem; text-transform: uppercase; letter-spacing: 0.14em; color: #c2410c; font-size: 0.78rem; font-weight: 700; }
    h2, h3, p, strong, span { margin: 0; }
    .card, .empty {
      background: rgba(255,255,255,0.86);
      border: 1px solid rgba(15,23,42,0.08);
      border-radius: 22px;
      padding: 1.25rem;
      box-shadow: 0 18px 40px rgba(15,23,42,0.06);
    }
    .list { flex: 1; display: grid; gap: 1rem; }
    .summary { width: min(320px, 100%); display: grid; gap: 0.85rem; }
    .item { display: flex; gap: 1rem; align-items: center; }
    img { width: 112px; height: 84px; object-fit: cover; border-radius: 16px; }
    .item-copy { display: grid; gap: 0.4rem; }
    .actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    button, .secondary-link {
      border: none; border-radius: 999px; padding: 0.75rem 1rem; font-weight: 700; cursor: pointer;
      background: linear-gradient(135deg, #c2410c, #ea580c); color: white; text-decoration: none;
    }
    .secondary { background: linear-gradient(135deg, #475569, #64748b); }
    .danger { background: linear-gradient(135deg, #b91c1c, #dc2626); }
    @media (max-width: 900px) { .layout, .page-head { flex-direction: column; } .summary { width: 100%; } }
  `]
})
export class CartComponent {
  cart = inject(CartService);
  auth = inject(AuthService);
  router = inject(Router);
  message: string | null = null;

  changeQty(productId: number, quantity: number): void {
    this.message = this.cart.updateQuantity(productId, quantity);
  }

  goCheckout(): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { redirectTo: '/checkout' } });
      return;
    }
    this.router.navigate(['/checkout']);
  }
}
