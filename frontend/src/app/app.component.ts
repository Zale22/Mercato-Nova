import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from './services/auth.service';
import { CartService } from './services/cart.service';
import { AsyncPipe } from '@angular/common';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, CommonModule, AsyncPipe],
  template: `
    <div class="shell">
      <header class="site-header">
        <a routerLink="/products" class="brand-mark">Mercato Nova</a>

        <nav class="site-nav">
          <a routerLink="/products" routerLinkActive="active" class="catalog-link">Catalogo</a>
          <a *ngIf="auth.hasRole('user')" routerLink="/promotions" routerLinkActive="active" class="promo-link">
            Promozioni
          </a>
          <a *ngIf="auth.hasRole('user')" routerLink="/cart" routerLinkActive="active" class="cart-link">
            Carrello
            <span class="cart-badge" *ngIf="cart.itemCount()">{{ cart.itemCount() }}</span>
            <span class="cart-timer" *ngIf="cart.itemCount()">{{ cart.formatRemainingTime() }}</span>
          </a>

          <ng-container *ngIf="auth.isLoggedIn(); else guestActions">
            <a
              *ngIf="auth.canManageProducts()"
              routerLink="/admin-dashboard"
              routerLinkActive="active"
              class="admin-link"
            >
              Dashboard
            </a>
            <a
              *ngIf="auth.canManageProducts()"
              routerLink="/manage-products"
              routerLinkActive="active"
              class="admin-link"
            >
              Prodotti
            </a>
            <a
              *ngIf="auth.canManageProducts()"
              routerLink="/apply-promotions"
              routerLinkActive="active"
              class="promo-link"
            >
              Applica promozioni
            </a>
            <a routerLink="/profile" routerLinkActive="active" class="profile-link">
              <img [src]="auth.currentProfileImage() || fallbackAvatar" [alt]="auth.currentUser() || 'Profilo'">
              <span>Profilo</span>
            </a>
            <button type="button" class="logout-btn" (click)="logout()">Esci</button>
          </ng-container>
        </nav>
      </header>

      <main class="page-content">
        <router-outlet></router-outlet>
      </main>

      <footer class="site-footer">
        <div class="footer-grid">
          <section>
            <p class="footer-kicker">Mercato Nova</p>
            <h2>Catalogo, checkout mock e promozioni gestite da un unico hub amministrativo.</h2>
          </section>

          <section>
            <p class="footer-kicker">Contatti</p>
            <ul>
              <li>support&#64;mercatonova.it</li>
              <li>+39 02 5555 0199</li>
              <li>Milano, Via delle Botteghe 24</li>
            </ul>
          </section>

          <section>
            <p class="footer-kicker">Mock Commerce</p>
            <p>Il checkout e gli ordini sono simulati, ma carrello, prezzi scontati e promozioni seguono regole reali di catalogo.</p>
          </section>

          <section>
            <p class="footer-kicker">Link rapidi</p>
            <ul>
              <li><a routerLink="/products">Catalogo</a></li>
              <li><a routerLink="/cart">Carrello</a></li>
              <li><a routerLink="/checkout">Checkout</a></li>
            </ul>
          </section>
        </div>
      </footer>
    </div>

    <ng-template #guestActions>
      <a routerLink="/login" routerLinkActive="active">Accedi</a>
      <a routerLink="/register" routerLinkActive="active" class="cta-link">Registrati</a>
    </ng-template>
  `,
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit {
  auth = inject(AuthService);
  cart = inject(CartService);
  router = inject(Router);
  fallbackAvatar = 'https://ui-avatars.com/api/?name=Guest&background=f97316&color=fff';

  ngOnInit(): void {
    this.cart.countdown$.subscribe();

    if (!this.auth.isLoggedIn()) {
      return;
    }

    this.auth.getMe().subscribe({
      error: () => {
        this.auth.logout();
        this.router.navigate(['/login']);
      }
    });
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/products']);
  }
}
