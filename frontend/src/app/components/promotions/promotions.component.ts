import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';
import { Discount, Product, ProductService, Tag } from '../../services/product.service';
import { TagService } from '../../services/tag.service';
import { DiscountService } from '../../services/discount.service';
import { AuthService } from '../../services/auth.service';
import { getApiErrorMessage } from '../../utils/api-error';

@Component({
  selector: 'app-promotions',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="promo-layout">
      <article class="card">
        <div>
          <p class="eyebrow">Applica promozioni</p>
          <h2>Sconti per prodotto o per categoria</h2>
        </div>

        <form [formGroup]="filtersForm" class="filters">
          <input type="text" formControlName="q" placeholder="Cerca prodotto o tag">
        </form>

        <div class="product-list">
          <label class="product-row" *ngFor="let product of products">
            <input type="checkbox" [checked]="selectedProductIds.has(product.id)" (change)="toggleProduct(product.id)">
            <div>
              <strong>{{ product.name }}</strong>
              <span>{{ product.finalPrice | currency:'EUR' }}<ng-container *ngIf="product.hasActiveDiscount"> · -{{ product.discountPercentage }}%</ng-container></span>
              <small *ngIf="product.tags.length">Tag: {{ tagNames(product) }}</small>
            </div>
          </label>
        </div>
      </article>

      <article class="card">
        <p class="eyebrow">Nuovo sconto</p>
        <form [formGroup]="discountForm" (ngSubmit)="createDiscount()" class="discount-form">
          <label>Nome campagna<input type="text" formControlName="name"></label>
          <label>Percentuale<input type="number" min="1" max="90" formControlName="percentage"></label>
          <label>Target
            <select formControlName="targetType">
              <option value="product">Prodotti selezionati</option>
              <option value="tag">Tag</option>
            </select>
          </label>
          <label *ngIf="discountForm.value.targetType === 'tag'">Tag target
            <select formControlName="tagId">
              <option [ngValue]="null">Seleziona tag</option>
              <option *ngFor="let tag of tags" [ngValue]="tag.id">{{ tag.name }}</option>
            </select>
          </label>
          <label>Inizio<input type="datetime-local" formControlName="startsAt"></label>
          <label>Fine<input type="datetime-local" formControlName="endsAt"></label>
          <button type="submit" [disabled]="discountForm.invalid">Applica sconto</button>
        </form>

        <form [formGroup]="tagForm" (ngSubmit)="createTag()" class="tag-form">
          <h3>Crea tag</h3>
          <label>Nome tag<input type="text" formControlName="name"></label>
          <button type="submit" class="secondary" [disabled]="tagForm.invalid">Aggiungi tag</button>
        </form>

        <p *ngIf="message" class="success">{{ message }}</p>
        <p *ngIf="error" class="error">{{ error }}</p>

        <div class="discounts">
          <h3>Sconti attivi e storici</h3>
          <article class="discount-row" *ngFor="let discount of discounts">
            <div>
              <strong>{{ discount.name }}</strong>
              <span>{{ discount.targetType === 'product' ? discount.productName : discount.tagName }} · {{ discount.percentage }}%</span>
              <small>{{ discount.status }}</small>
            </div>
            <div class="actions">
              <button *ngIf="auth.hasRole('superadmin')" type="button" class="secondary" (click)="deactivate(discount.id)">Disattiva</button>
              <button *ngIf="auth.hasRole('superadmin')" type="button" class="danger" (click)="remove(discount.id)">Elimina</button>
            </div>
          </article>
        </div>
      </article>
    </section>
  `,
  styles: [`
    .promo-layout { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(300px, 0.8fr); gap: 1.25rem; }
    .card {
      background: rgba(255,255,255,0.86);
      border: 1px solid rgba(15,23,42,0.08);
      border-radius: 24px;
      padding: 1.25rem;
      box-shadow: 0 18px 40px rgba(15,23,42,0.06);
      display: grid;
      gap: 1rem;
    }
    .eyebrow { margin: 0; text-transform: uppercase; letter-spacing: 0.14em; color: #c2410c; font-size: 0.78rem; font-weight: 700; }
    .filters, .discount-form, .tag-form { display: grid; gap: 0.8rem; }
    .product-list, .discounts { display: grid; gap: 0.75rem; }
    .product-row, .discount-row {
      display: flex; gap: 0.75rem; justify-content: space-between; align-items: center;
      padding: 0.85rem; border-radius: 18px; background: #fff7ed;
    }
    .product-row div, .discount-row div { display: grid; gap: 0.2rem; }
    input, select {
      width: 100%; padding: 0.8rem 0.95rem; border-radius: 14px; border: 1px solid #d6d3d1; background: #fffdfc;
    }
    button {
      border: none; border-radius: 999px; padding: 0.75rem 1rem; font-weight: 700; cursor: pointer;
      background: linear-gradient(135deg, #c2410c, #ea580c); color: white;
    }
    .secondary { background: linear-gradient(135deg, #475569, #64748b); }
    .danger { background: linear-gradient(135deg, #b91c1c, #dc2626); }
    .actions { display: flex !important; gap: 0.5rem; }
    .success, .error { padding: 0.85rem 1rem; border-radius: 14px; }
    .success { background: #f0fdf4; color: #15803d; }
    .error { background: #fef2f2; color: #b91c1c; }
    h2, h3, p, strong, span, small { margin: 0; }
    @media (max-width: 960px) { .promo-layout { grid-template-columns: 1fr; } }
  `]
})
export class PromotionsComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private productService = inject(ProductService);
  private tagService = inject(TagService);
  private discountService = inject(DiscountService);
  private destroy$ = new Subject<void>();
  auth = inject(AuthService);

  products: Product[] = [];
  tags: Tag[] = [];
  discounts: Discount[] = [];
  selectedProductIds = new Set<number>();
  message: string | null = null;
  error: string | null = null;

  filtersForm = this.fb.group({
    q: ['']
  });

  discountForm = this.fb.group({
    name: [''],
    percentage: [10, [Validators.required, Validators.min(1), Validators.max(90)]],
    targetType: ['product', [Validators.required]],
    tagId: [null as number | null],
    startsAt: [''],
    endsAt: ['']
  });

  tagForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]]
  });

  ngOnInit(): void {
    this.loadProducts();
    this.loadTags();
    this.loadDiscounts();

    this.filtersForm.controls.q.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.loadProducts());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadProducts(): void {
    this.productService.getProducts({ q: this.filtersForm.value.q || '' }).subscribe({
      next: (products) => {
        this.products = products;
      },
      error: (err) => this.error = getApiErrorMessage(err, 'Impossibile caricare i prodotti.')
    });
  }

  loadTags(): void {
    this.tagService.getTags().subscribe({
      next: (tags) => this.tags = tags,
      error: (err) => this.error = getApiErrorMessage(err, 'Impossibile caricare i tag.')
    });
  }

  loadDiscounts(): void {
    this.discountService.getDiscounts().subscribe({
      next: (discounts) => this.discounts = discounts,
      error: (err) => this.error = getApiErrorMessage(err, 'Impossibile caricare gli sconti.')
    });
  }

  toggleProduct(productId: number): void {
    if (this.selectedProductIds.has(productId)) {
      this.selectedProductIds.delete(productId);
    } else {
      this.selectedProductIds.add(productId);
    }
  }

  createDiscount(): void {
    const targetType = this.discountForm.value.targetType as 'product' | 'tag';
    const targetIds = targetType === 'product'
      ? [...this.selectedProductIds]
      : (this.discountForm.value.tagId ? [this.discountForm.value.tagId] : []);

    this.discountService.createDiscount({
      name: this.discountForm.value.name?.trim() || undefined,
      targetType,
      targetIds,
      percentage: Number(this.discountForm.value.percentage),
      startsAt: this.discountForm.value.startsAt || null,
      endsAt: this.discountForm.value.endsAt || null
    }).subscribe({
      next: () => {
        this.message = 'Sconto applicato con successo.';
        this.error = null;
        this.selectedProductIds.clear();
        this.discountForm.patchValue({ name: '', percentage: 10, targetType: 'product', tagId: null, startsAt: '', endsAt: '' });
        this.loadDiscounts();
        this.loadProducts();
      },
      error: (err) => this.error = getApiErrorMessage(err, 'Applicazione sconto non riuscita.')
    });
  }

  createTag(): void {
    if (this.tagForm.invalid) {
      this.tagForm.markAllAsTouched();
      return;
    }

    this.tagService.createTag({ name: this.tagForm.value.name!.trim() }).subscribe({
      next: () => {
        this.message = 'Tag creato con successo.';
        this.error = null;
        this.tagForm.reset({ name: '' });
        this.loadTags();
      },
      error: (err) => this.error = getApiErrorMessage(err, 'Creazione tag non riuscita.')
    });
  }

  deactivate(id: number): void {
    this.discountService.deactivateDiscount(id).subscribe({
      next: () => {
        this.message = 'Sconto disattivato.';
        this.error = null;
        this.loadDiscounts();
        this.loadProducts();
      },
      error: (err) => this.error = getApiErrorMessage(err, 'Disattivazione non riuscita.')
    });
  }

  remove(id: number): void {
    this.discountService.deleteDiscount(id).subscribe({
      next: () => {
        this.message = 'Sconto eliminato.';
        this.error = null;
        this.loadDiscounts();
        this.loadProducts();
      },
      error: (err) => this.error = getApiErrorMessage(err, 'Eliminazione non riuscita.')
    });
  }

  tagNames(product: Product): string {
    return product.tags.map((tag) => tag.name).join(', ');
  }
}
