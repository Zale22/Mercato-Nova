import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { DashboardService, DashboardMetric, DashboardProductCount, DashboardRatedProduct, DashboardStats } from '../../services/dashboard.service';
import { StarRatingComponent } from '../star-rating/star-rating.component';
import { getApiErrorMessage } from '../../utils/api-error';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, StarRatingComponent],
  template: `
    <section class="dashboard-shell" *ngIf="stats as data; else loadingState">
      <header class="dashboard-header">
        <div>
          <p class="eyebrow">Dashboard admin</p>
          <h2>Statistiche operative del catalogo</h2>
        </div>
      </header>

      <section class="summary-grid">
        <article class="metric-card">
          <span>Utenti</span>
          <strong>{{ data.summary.totalUsers }}</strong>
        </article>
        <article class="metric-card">
          <span>Prodotti</span>
          <strong>{{ data.summary.totalProducts }}</strong>
        </article>
        <article class="metric-card">
          <span>Ordini</span>
          <strong>{{ data.summary.totalOrders }}</strong>
        </article>
        <article class="metric-card">
          <span>Ricavi mock</span>
          <strong>{{ data.summary.totalRevenue | currency:'EUR' }}</strong>
        </article>
        <article class="metric-card">
          <span>Wishlist</span>
          <strong>{{ data.summary.wishlistEntries }}</strong>
        </article>
        <article class="metric-card">
          <span>Recensioni</span>
          <strong>{{ data.summary.totalReviews }}</strong>
        </article>
        <article class="metric-card">
          <span>Sconti attivi</span>
          <strong>{{ data.summary.activeDiscounts }}</strong>
        </article>
        <article class="metric-card">
          <span>Media globale rating</span>
          <strong>{{ data.summary.averageReviewRating | number:'1.1-2' }}/5</strong>
        </article>
      </section>

      <section class="chart-grid">
        <article class="chart-card">
          <h3>Utenti per ruolo</h3>
          <div class="bar-list">
            <div class="bar-row" *ngFor="let item of data.usersByRole">
              <span>{{ item.label }}</span>
              <div class="bar-track"><div class="bar-fill" [style.width.%]="barWidth(item.value, data.usersByRole)"></div></div>
              <strong>{{ item.value }}</strong>
            </div>
          </div>
        </article>

        <article class="chart-card">
          <h3>Distribuzione stock</h3>
          <div class="bar-list">
            <div class="bar-row" *ngFor="let item of data.stockDistribution">
              <span>{{ item.label }}</span>
              <div class="bar-track"><div class="bar-fill alt" [style.width.%]="barWidth(item.value, data.stockDistribution)"></div></div>
              <strong>{{ item.value }}</strong>
            </div>
          </div>
        </article>

        <article class="chart-card">
          <h3>Top wishlist</h3>
          <div class="bar-list">
            <div class="bar-row" *ngFor="let item of data.topWishlistedProducts">
              <span>{{ item.name }}</span>
              <div class="bar-track"><div class="bar-fill accent" [style.width.%]="barWidth(item.value, data.topWishlistedProducts)"></div></div>
              <strong>{{ item.value }}</strong>
            </div>
          </div>
        </article>

        <article class="chart-card">
          <h3>Top rating prodotti</h3>
          <div class="rating-list">
            <div class="rating-row" *ngFor="let item of data.topRatedProducts">
              <strong>{{ item.name }}</strong>
              <app-star-rating [value]="item.averageRating" [count]="item.reviewCount" [showCount]="true"></app-star-rating>
            </div>
          </div>
        </article>

        <article class="chart-card wide">
          <h3>Ordini ultimi 7 giorni</h3>
          <div class="day-grid">
            <div class="day-card" *ngFor="let item of data.ordersByDay">
              <span>{{ item.day }}</span>
              <strong>{{ item.totalOrders }} ordini</strong>
              <small>{{ item.revenue | currency:'EUR' }}</small>
            </div>
          </div>
        </article>

        <article class="chart-card">
          <h3>Recensioni per voto</h3>
          <div class="bar-list">
            <div class="bar-row" *ngFor="let item of data.reviewsByRating">
              <span>{{ item.rating }} stelle</span>
              <div class="bar-track"><div class="bar-fill gold" [style.width.%]="barWidth(item.total, data.reviewsByRating)"></div></div>
              <strong>{{ item.total }}</strong>
            </div>
          </div>
        </article>
      </section>
    </section>

    <ng-template #loadingState>
      <section class="dashboard-shell">
        <p *ngIf="!error">Caricamento dashboard...</p>
        <p *ngIf="error" class="error">{{ error }}</p>
      </section>
    </ng-template>
  `,
  styles: [`
    .dashboard-shell {
      display: grid;
      gap: 1.25rem;
    }
    .dashboard-header,
    .metric-card,
    .chart-card {
      background: rgba(255, 255, 255, 0.9);
      border: 1px solid rgba(15, 23, 42, 0.08);
      border-radius: 24px;
      padding: 1.25rem;
      box-shadow: 0 18px 40px rgba(15, 23, 42, 0.06);
    }
    .eyebrow {
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 0.16em;
      color: #c2410c;
      font-weight: 700;
      font-size: 0.78rem;
    }
    .summary-grid,
    .chart-grid {
      display: grid;
      gap: 1rem;
    }
    .summary-grid {
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    }
    .chart-grid {
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    }
    .metric-card {
      display: grid;
      gap: 0.35rem;
    }
    .metric-card span,
    .chart-card span,
    small {
      color: #6b7280;
    }
    .metric-card strong {
      font-size: 1.7rem;
      color: #111827;
    }
    .bar-list,
    .rating-list,
    .day-grid {
      display: grid;
      gap: 0.85rem;
    }
    .bar-row,
    .rating-row {
      display: grid;
      gap: 0.45rem;
    }
    .bar-track {
      width: 100%;
      height: 12px;
      border-radius: 999px;
      background: #e5e7eb;
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(135deg, #2563eb, #38bdf8);
    }
    .bar-fill.alt { background: linear-gradient(135deg, #16a34a, #86efac); }
    .bar-fill.accent { background: linear-gradient(135deg, #c2410c, #fb923c); }
    .bar-fill.gold { background: linear-gradient(135deg, #ca8a04, #fde047); }
    .day-grid {
      grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    }
    .day-card {
      padding: 0.9rem;
      border-radius: 18px;
      background: #fff7ed;
      display: grid;
      gap: 0.25rem;
    }
    .wide {
      grid-column: 1 / -1;
    }
    .error {
      color: #b91c1c;
      margin: 0;
    }
    h2, h3, p, strong {
      margin: 0;
    }
  `]
})
export class AdminDashboardComponent implements OnInit {
  private dashboardService = inject(DashboardService);
  stats: DashboardStats | null = null;
  error: string | null = null;

  ngOnInit(): void {
    this.dashboardService.getStats().subscribe({
      next: (stats) => {
        this.stats = stats;
      },
      error: (err) => {
        this.error = getApiErrorMessage(err, 'Impossibile caricare la dashboard.');
      }
    });
  }

  barWidth(value: number, items: Array<DashboardMetric | DashboardProductCount | { total: number }>): number {
    const values = items.map((item) => ('value' in item ? item.value : item.total));
    const max = Math.max(...values, 1);
    return (value / max) * 100;
  }
}
