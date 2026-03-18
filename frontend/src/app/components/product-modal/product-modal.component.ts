import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Product } from '../../services/product.service';
import { StarRatingComponent } from '../star-rating/star-rating.component';

@Component({
  selector: 'app-product-modal',
  standalone: true,
  imports: [CommonModule, StarRatingComponent],
  template: `
    <div class="modal-backdrop" *ngIf="product" (click)="close.emit()">
      <div class="modal-card" (click)="$event.stopPropagation()">
        <button type="button" class="close-button" (click)="close.emit()">Chiudi</button>
        <img [src]="product.image" [alt]="product.name">
        <div class="modal-content">
          <p class="eyebrow">Dettaglio prodotto</p>
          <h3>{{ product.name }}</h3>
          <p class="price">{{ (product.finalPrice || product.originalPrice || product.price) | currency:'EUR' }}</p>
          <p class="price-note" *ngIf="product.hasActiveDiscount">
            {{ product.originalPrice | currency:'EUR' }} · -{{ product.discountPercentage }}%
          </p>
          <app-star-rating [value]="product.averageRating" [count]="product.reviewCount" [showCount]="true"></app-star-rating>
          <p class="description">{{ product.description }}</p>
          <p class="meta" *ngIf="product.color || product.material">
            {{ product.color?.name || 'Colore n/d' }} · {{ product.material?.name || 'Materiale n/d' }}
          </p>
          <p class="meta" [class.out-of-stock]="!product.isAvailable">Stock disponibile: {{ product.stock }}</p>
          <div class="tag-list" *ngIf="product.tags.length">
            <span *ngFor="let tag of product.tags">{{ tag.name }}</span>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.64);
      display: grid;
      place-items: center;
      padding: 1rem;
      z-index: 50;
    }
    .modal-card {
      width: min(780px, 100%);
      background: #fffaf4;
      border-radius: 24px;
      overflow: hidden;
      box-shadow: 0 30px 80px rgba(15, 23, 42, 0.3);
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(280px, 0.9fr);
      position: relative;
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      min-height: 320px;
    }
    .modal-content {
      padding: 1.5rem;
      display: grid;
      align-content: center;
      gap: 0.9rem;
    }
    .eyebrow {
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 0.16em;
      font-size: 0.75rem;
      color: #c2410c;
      font-weight: 700;
    }
    h3, .price, .description, .price-note, .meta {
      margin: 0;
    }
    h3 {
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 2rem;
      color: #111827;
    }
    .price {
      color: #c2410c;
      font-size: 1.3rem;
      font-weight: 700;
    }
    .description {
      color: #4b5563;
      line-height: 1.7;
    }
    .price-note {
      color: #6b7280;
      text-decoration: line-through;
      font-size: 0.92rem;
    }
    .tag-list {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .meta {
      color: #6b7280;
      font-size: 0.92rem;
    }
    .out-of-stock {
      color: #b91c1c;
      font-weight: 700;
    }
    .tag-list span {
      background: #fff7ed;
      color: #9a3412;
      border-radius: 999px;
      padding: 0.45rem 0.75rem;
      font-size: 0.85rem;
      font-weight: 700;
    }
    .close-button {
      position: absolute;
      top: 1rem;
      right: 1rem;
      border: none;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.92);
      padding: 0.7rem 1rem;
      cursor: pointer;
      font-weight: 700;
    }
    @media (max-width: 720px) {
      .modal-card {
        grid-template-columns: 1fr;
      }
      img {
        min-height: 220px;
      }
    }
  `]
})
export class ProductModalComponent {
  @Input() product: Product | null = null;
  @Output() close = new EventEmitter<void>();
}
