import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-star-rating',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="rating-shell" [class.compact]="compact">
      <div class="stars" [style.--fill.%]="fillPercentage()">
        <span class="stars-base">★★★★★</span>
        <span class="stars-fill">★★★★★</span>
      </div>
      <span class="rating-value">{{ value | number:'1.1-2' }}/5</span>
      <span *ngIf="showCount && count !== null" class="rating-count">({{ count }})</span>
    </div>
  `,
  styles: [`
    .rating-shell {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      flex-wrap: wrap;
    }
    .stars {
      position: relative;
      display: inline-block;
      line-height: 1;
      letter-spacing: 0.08em;
      font-size: 1.1rem;
    }
    .stars-base,
    .stars-fill {
      display: block;
      font-weight: 700;
    }
    .stars-base {
      color: transparent;
      -webkit-text-stroke: 1px #eab308;
    }
    .stars-fill {
      position: absolute;
      left: 0;
      top: 0;
      width: calc(var(--fill) * 1%);
      overflow: hidden;
      color: #facc15;
      white-space: nowrap;
    }
    .rating-value,
    .rating-count {
      color: #6b7280;
      font-weight: 700;
      font-size: 0.92rem;
    }
    .compact .stars {
      font-size: 0.98rem;
    }
  `]
})
export class StarRatingComponent {
  @Input() value = 0;
  @Input() count: number | null = null;
  @Input() compact = false;
  @Input() showCount = false;

  fillPercentage(): number {
    return Math.max(0, Math.min(100, (this.value / 5) * 100));
  }
}
