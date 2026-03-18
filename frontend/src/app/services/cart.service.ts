import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { interval, map, Observable, startWith, tap } from 'rxjs';
import { Product } from './product.service';
import { buildApiUrl } from '../utils/api';

export interface CartItem {
  productId: number;
  name: string;
  image: string;
  quantity: number;
  originalPrice: number;
  finalPrice: number;
  stock: number;
}

export interface MockOrder {
  id: string;
  createdAt: string;
  customerName: string;
  email: string;
  address: string;
  city: string;
  zipCode: string;
  paymentMethod: string;
  notes: string;
  total: number;
  items: CartItem[];
}

export interface CheckoutPayload {
  customerName: string;
  email: string;
  address: string;
  city: string;
  zipCode: string;
  paymentMethod: string;
  notes: string;
}

interface CheckoutApiResponse {
  orderId: string;
  createdAt: string;
  customerName: string;
  email: string;
  address: string;
  city: string;
  zipCode: string;
  paymentMethod: string;
  notes: string;
  total: number;
}

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private checkoutUrl = buildApiUrl('/checkout');
  private http = inject(HttpClient);
  private storage = typeof localStorage !== 'undefined' ? localStorage : null;
  private cartKey = 'mercato-nova-cart';
  private ordersKey = 'mercato-nova-orders';
  private expiresAtKey = 'mercato-nova-cart-expires-at';
  private expiryDurationMs = 15 * 60 * 1000;

  items = signal<CartItem[]>(this.read<CartItem[]>(this.cartKey, []));
  orders = signal<MockOrder[]>(this.read<MockOrder[]>(this.ordersKey, []));
  expiresAt = signal<string | null>(this.read<string | null>(this.expiresAtKey, null));
  itemCount = computed(() => this.items().reduce((total, item) => total + item.quantity, 0));
  total = computed(() => Number(this.items().reduce((sum, item) => sum + (item.finalPrice * item.quantity), 0).toFixed(2)));
  remainingMs = signal<number>(this.computeRemainingMs());
  countdown$ = interval(1000).pipe(
    startWith(0),
    map(() => {
      const nextRemaining = this.computeRemainingMs();
      this.remainingMs.set(nextRemaining);
      if (this.items().length && nextRemaining <= 0) {
        this.clearCart('expired');
      }
      return nextRemaining;
    })
  );

  constructor() {
    if (this.items().length && !this.expiresAt()) {
      this.ensureExpiry();
    }
    this.remainingMs.set(this.computeRemainingMs());
    if (this.items().length && this.remainingMs() <= 0) {
      this.clearCart('expired');
    }
  }

  addProduct(product: Product): string | null {
    if (product.stock <= 0) {
      return 'Prodotto non disponibile.';
    }

    const existing = this.items().find((item) => item.productId === product.id);

    if (existing) {
      if (existing.quantity >= existing.stock) {
        return 'Hai raggiunto la quantita massima disponibile.';
      }
      this.updateQuantity(product.id, existing.quantity + 1);
      return null;
    }

    this.ensureExpiry();
    this.saveItems([
      ...this.items(),
      {
        productId: product.id,
        name: product.name,
        image: product.image,
        quantity: 1,
        originalPrice: product.originalPrice,
        finalPrice: product.finalPrice,
        stock: product.stock
      }
    ]);
    return null;
  }

  updateQuantity(productId: number, quantity: number): string | null {
    const currentItem = this.items().find((item) => item.productId === productId);
    if (!currentItem) {
      return 'Prodotto non presente nel carrello.';
    }

    if (quantity <= 0) {
      this.removeProduct(productId);
      return null;
    }

    if (quantity > currentItem.stock) {
      return 'Quantita superiore allo stock disponibile.';
    }

    this.saveItems(this.items().map((item) => (
      item.productId === productId
        ? { ...item, quantity }
        : item
    )));
    return null;
  }

  removeProduct(productId: number): void {
    this.saveItems(this.items().filter((item) => item.productId !== productId));
  }

  clearCart(reason: 'manual' | 'expired' | 'checkout' = 'manual'): void {
    this.saveItems([]);
    this.expiresAt.set(null);
    this.storage?.removeItem(this.expiresAtKey);
    if (reason === 'expired') {
      this.remainingMs.set(0);
    }
  }

  refreshProductStock(products: Product[]): void {
    if (!this.items().length) {
      return;
    }

    const productsById = new Map(products.map((product) => [product.id, product]));
    const nextItems = this.items().map((item) => {
      const product = productsById.get(item.productId);
      if (!product) {
        return item;
      }

      if (product.stock <= 0) {
        return {
          ...item,
          stock: 0,
          quantity: 1,
          finalPrice: product.finalPrice,
          originalPrice: product.originalPrice
        };
      }

      return {
        ...item,
        stock: product.stock,
        finalPrice: product.finalPrice,
        originalPrice: product.originalPrice,
        quantity: Math.min(item.quantity, product.stock)
      };
    });

    this.saveItems(nextItems);
  }

  checkout(payload: CheckoutPayload): Observable<MockOrder> {
    const requestPayload = {
      ...payload,
      items: this.items().map((item) => ({
        productId: item.productId,
        quantity: item.quantity
      }))
    };

    return this.http.post<CheckoutApiResponse>(this.checkoutUrl, requestPayload).pipe(
      map((response) => ({
        id: response.orderId,
        createdAt: response.createdAt,
        customerName: response.customerName,
        email: response.email,
        address: response.address,
        city: response.city,
        zipCode: response.zipCode,
        paymentMethod: response.paymentMethod,
        notes: response.notes,
        total: response.total,
        items: []
      })),
      tap((order) => {
        const savedOrder: MockOrder = {
          ...order,
          items: this.items()
        };
        const nextOrders = [savedOrder, ...this.orders()];
        this.orders.set(nextOrders);
        this.storage?.setItem(this.ordersKey, JSON.stringify(nextOrders));
        this.clearCart('checkout');
      })
    );
  }

  formatRemainingTime(): string {
    const remaining = Math.max(this.remainingMs(), 0);
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  private saveItems(items: CartItem[]): void {
    this.items.set(items);
    this.storage?.setItem(this.cartKey, JSON.stringify(items));
    if (!items.length) {
      this.expiresAt.set(null);
      this.storage?.removeItem(this.expiresAtKey);
    }
  }

  private ensureExpiry(): void {
    if (this.expiresAt()) {
      return;
    }

    const nextExpiry = new Date(Date.now() + this.expiryDurationMs).toISOString();
    this.expiresAt.set(nextExpiry);
    this.storage?.setItem(this.expiresAtKey, JSON.stringify(nextExpiry));
    this.remainingMs.set(this.computeRemainingMs());
  }

  private computeRemainingMs(): number {
    if (!this.expiresAt()) {
      return 0;
    }
    return new Date(this.expiresAt() as string).getTime() - Date.now();
  }

  private read<T>(key: string, fallback: T): T {
    if (!this.storage) {
      return fallback;
    }

    const raw = this.storage.getItem(key);
    if (!raw) {
      return fallback;
    }

    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
}
