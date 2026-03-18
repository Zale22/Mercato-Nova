import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService, UserProfile, UserRole } from '../../services/auth.service';
import { UserListResponse, UserService } from '../../services/user.service';
import { CartItem, CartService, MockOrder } from '../../services/cart.service';
import { WishlistService } from '../../services/wishlist.service';
import { ReviewService, UserReview } from '../../services/review.service';
import { StarRatingComponent } from '../star-rating/star-rating.component';
import { getApiErrorMessage } from '../../utils/api-error';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, StarRatingComponent],
  template: `
    <section class="profile-layout">
      <article class="profile-card">
        <div class="profile-header">
          <img [src]="profilePreview" [alt]="auth.currentUser() || 'Profilo'">
          <div>
            <p class="eyebrow">Profilo</p>
            <h2>{{ auth.currentUser() }}</h2>
            <span class="role-badge">{{ auth.currentRole() }}</span>
            <app-star-rating [value]="currentProfileRating" [count]="currentProfileReviewCount" [showCount]="true"></app-star-rating>
          </div>
        </div>

        <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="profile-form">
          <label>Username<input type="text" formControlName="username"></label>
          <label>Email<input type="text" formControlName="email"></label>

          <div class="avatar-upload">
            <div class="avatar-stage">
              <div class="avatar-preview">
                <img [src]="profilePreview" [alt]="auth.currentUser() || 'Avatar profilo'">
              </div>
              <div class="avatar-copy">
                <strong>Immagine profilo</strong>
                <p>Carica una foto, regola il ritaglio e salva l avatar nel database come stringa base64.</p>
                <label class="upload-trigger">
                  <input type="file" accept="image/*" (change)="onProfileImageSelected($event)">
                  Scegli immagine
                </label>
              </div>
            </div>

            <div class="crop-panel" *ngIf="cropSource">
              <div class="crop-controls">
                <label>Zoom<input type="range" min="1" max="2.8" step="0.05" [value]="cropZoom" (input)="updateCropValue('zoom', $event)"></label>
                <label>Sposta orizzontalmente<input type="range" min="0" max="100" step="1" [value]="cropOffsetX" (input)="updateCropValue('x', $event)"></label>
                <label>Sposta verticalmente<input type="range" min="0" max="100" step="1" [value]="cropOffsetY" (input)="updateCropValue('y', $event)"></label>
              </div>
            </div>
            <canvas #cropCanvas width="320" height="320" class="hidden-canvas"></canvas>
          </div>

          <button type="submit" [disabled]="profileForm.invalid">Salva modifiche</button>
        </form>

        <p *ngIf="profileMessage" class="message success">{{ profileMessage }}</p>
        <p *ngIf="profileError" class="message error">{{ profileError }}</p>
      </article>

      <article class="manage-card">
        <div class="section-head">
          <div>
            <p class="eyebrow">Wishlist</p>
            <h3>Prodotti salvati</h3>
          </div>
          <span class="counter">{{ wishlist.items().length }} articoli</span>
        </div>

        <div class="wishlist-grid" *ngIf="wishlist.items().length; else noWishlist">
          <article class="wishlist-card" *ngFor="let item of wishlist.items()">
            <img [src]="item.image" [alt]="item.name">
            <div>
              <strong>{{ item.name }}</strong>
              <app-star-rating *ngIf="item.reviewCount" [value]="item.averageRating" [count]="item.reviewCount" [showCount]="true" [compact]="true"></app-star-rating>
              <span>{{ item.finalPrice | currency:'EUR' }}</span>
            </div>
          </article>
        </div>
        <ng-template #noWishlist>
          <p>Nessun prodotto salvato in wishlist.</p>
        </ng-template>
      </article>

      <article class="manage-card">
        <div class="section-head">
          <div>
            <p class="eyebrow">Ordini mock</p>
            <h3>Storico locale del browser</h3>
          </div>
          <span class="counter">{{ cart.orders().length }} ordini</span>
        </div>

        <div class="order-list" *ngIf="cart.orders().length; else noOrders">
          <div class="order-card" *ngFor="let order of cart.orders()">
            <div class="order-head">
              <div>
                <strong>{{ order.id }}</strong>
                <span>{{ order.customerName }} · {{ order.createdAt | date:'short' }}</span>
              </div>
              <span class="role-chip">{{ order.total | currency:'EUR' }}</span>
            </div>

            <div class="order-items">
              <div class="order-item" *ngFor="let item of order.items">
                <div class="order-item-info">
                  <img [src]="item.image" [alt]="item.name">
                  <div>
                    <strong>{{ item.name }}</strong>
                    <span>Quantità: {{ item.quantity }}</span>
                    <span class="review-state" *ngIf="hasReviewed(item.productId)">Già recensito · {{ reviewSummary(item.productId) }}</span>
                  </div>
                </div>
                <button type="button" class="review-trigger" (click)="startReview(order, item)">{{ hasReviewed(item.productId) ? 'Modifica recensione' : 'Recensisci' }}</button>
              </div>
            </div>
          </div>

          <div class="review-composer" *ngIf="selectedReviewItem && selectedReviewOrder">
            <div class="section-head">
              <div>
                <p class="eyebrow">Recensione</p>
                <h3>{{ selectedReviewItem.name }}</h3>
              </div>
              <button type="button" class="secondary" (click)="cancelReview()">Chiudi</button>
            </div>

            <form [formGroup]="reviewForm" (ngSubmit)="submitReview()" class="profile-form" novalidate>
              <label>Valutazione
                <select formControlName="rating">
                  <option [ngValue]="5">5 stelle</option>
                  <option [ngValue]="4">4 stelle</option>
                  <option [ngValue]="3">3 stelle</option>
                  <option [ngValue]="2">2 stelle</option>
                  <option [ngValue]="1">1 stella</option>
                </select>
              </label>
              <label>Commento
                <textarea rows="4" formControlName="comment" placeholder="Scrivi una recensione per questo articolo"></textarea>
              </label>
              <button type="submit" [disabled]="reviewForm.invalid">Salva recensione</button>
            </form>

            <p *ngIf="reviewMessage" class="message success">{{ reviewMessage }}</p>
            <p *ngIf="reviewError" class="message error">{{ reviewError }}</p>
          </div>
        </div>
        <ng-template #noOrders>
          <p>Nessun ordine mock registrato in questo browser.</p>
        </ng-template>
      </article>

      <article class="manage-card" *ngIf="auth.hasRole('admin', 'superadmin')">
        <div class="admin-account-grid" [class.single-column]="!auth.hasRole('superadmin')">
          <section class="admin-section">
            <div class="section-head">
              <div>
                <p class="eyebrow">Gestione account</p>
                <h3>Crea un nuovo account</h3>
              </div>
            </div>

            <form [formGroup]="accountForm" (ngSubmit)="createAccount()" class="profile-form">
              <label>Username<input type="text" formControlName="username"></label>
              <label>Email<input type="text" formControlName="email"></label>
              <label>Password<input type="password" formControlName="password"></label>
              <label>Ruolo
                <select formControlName="role">
                  <option value="user">user</option>
                  <option value="admin">admin</option>
                </select>
              </label>
              <button type="submit" [disabled]="accountForm.invalid">Crea account</button>
            </form>

            <p *ngIf="accountMessage" class="message success">{{ accountMessage }}</p>
            <p *ngIf="accountError" class="message error">{{ accountError }}</p>
          </section>

          <section class="admin-section user-list" *ngIf="auth.hasRole('superadmin') && usersState">
            <div class="section-head">
              <div>
                <p class="eyebrow">Utenti registrati</p>
                <h3>Utenti e admin</h3>
              </div>
              <span class="counter">{{ usersState.total }} account</span>
            </div>

            <button type="button" class="user-row selectable" *ngFor="let user of usersState.items" (click)="selectUser(user)">
              <div class="user-info">
                <img [src]="user.profileImage" [alt]="user.username">
                <div>
                  <strong>{{ user.username }}</strong>
                  <span>{{ user.email }}</span>
                </div>
              </div>
              <div class="user-actions">
                <app-star-rating [value]="user.averageRating || 0" [count]="user.reviewCount || 0" [showCount]="true" [compact]="true"></app-star-rating>
                <span class="role-chip">{{ user.role }}</span>
              </div>
            </button>

            <div class="selected-user-card" *ngIf="selectedUser">
              <div class="selected-user-head">
                <div class="user-info">
                  <img [src]="selectedUser.profileImage" [alt]="selectedUser.username">
                  <div>
                    <strong>{{ selectedUser.username }}</strong>
                    <span>{{ selectedUser.email }}</span>
                  </div>
                </div>
                <button type="button" class="danger" (click)="deleteAccount(selectedUser)">Elimina</button>
              </div>
              <p class="eyebrow">Valutazione media utente</p>
              <app-star-rating [value]="selectedUser.averageRating || 0" [count]="selectedUser.reviewCount || 0" [showCount]="true"></app-star-rating>
            </div>

            <div class="paginator">
              <button type="button" class="secondary" (click)="changePage(-1)" [disabled]="usersState.page <= 1">Precedente</button>
              <span>Pagina {{ usersState.page }} / {{ usersState.totalPages }}</span>
              <button type="button" class="secondary" (click)="changePage(1)" [disabled]="usersState.page >= usersState.totalPages">Successiva</button>
            </div>
          </section>
        </div>
      </article>
    </section>
  `,
  styles: [`
    .profile-layout { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 1.5rem; }
    .profile-card, .manage-card { background: rgba(255, 255, 255, 0.84); border: 1px solid rgba(15, 23, 42, 0.08); border-radius: 24px; padding: 1.5rem; box-shadow: 0 24px 60px rgba(15, 23, 42, 0.08); }
    .admin-account-grid { display: grid; grid-template-columns: minmax(300px, 380px) minmax(0, 1fr); gap: 1.25rem; align-items: start; }
    .admin-account-grid.single-column { grid-template-columns: minmax(0, 420px); }
    .admin-section { display: grid; gap: 0.9rem; align-content: start; }
    .profile-header, .avatar-stage, .section-head, .order-head, .order-item, .user-row, .selected-user-head, .paginator { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
    .profile-header { justify-content: flex-start; margin-bottom: 1.5rem; }
    .profile-header img, .user-info img, .wishlist-card img, .order-item-info img { width: 76px; height: 76px; min-width: 76px; min-height: 76px; flex: 0 0 auto; border-radius: 50%; object-fit: cover; border: 3px solid #fdba74; }
    .wishlist-card img, .order-item-info img { width: 70px; height: 70px; min-width: 70px; min-height: 70px; border-radius: 18px; }
    .eyebrow { margin: 0 0 0.35rem; text-transform: uppercase; letter-spacing: 0.16em; font-size: 0.75rem; color: #c2410c; font-weight: 700; }
    h2, h3, strong, span, p { margin: 0; }
    .role-badge, .role-chip, .counter { display: inline-flex; align-items: center; border-radius: 999px; padding: 0.4rem 0.8rem; background: #ffedd5; color: #9a3412; font-weight: 700; text-transform: uppercase; font-size: 0.8rem; }
    .profile-form, .avatar-upload, .crop-panel, .crop-controls, .user-list, .wishlist-grid, .order-list, .order-items, .review-composer { display: grid; gap: 0.9rem; }
    .order-card, .selected-user-card { padding: 1rem; border-radius: 18px; background: #fff7ed; }
    .order-item { padding: 0.85rem 0; border-top: 1px solid rgba(194, 65, 12, 0.12); }
    .order-item:first-child { border-top: none; padding-top: 0; }
    .order-item:last-child { padding-bottom: 0; }
    .order-item-info, .user-info { display: flex; align-items: center; gap: 0.75rem; }
    .user-info div, .wishlist-card div, .order-item-info div { display: grid; gap: 0.25rem; }
    label { display: grid; gap: 0.45rem; font-weight: 700; color: #374151; }
    input, select, textarea { width: 100%; padding: 0.85rem 1rem; border: 1px solid #d6d3d1; border-radius: 14px; background: #fffdfc; }
    input[type='range'] { padding: 0; accent-color: #c2410c; }
    .avatar-upload { padding: 1rem; border-radius: 20px; background: linear-gradient(135deg, rgba(255, 247, 237, 0.95), rgba(255, 255, 255, 0.92)); border: 1px solid rgba(194, 65, 12, 0.12); }
    .avatar-preview { width: 124px; height: 124px; min-width: 124px; min-height: 124px; flex: 0 0 auto; border-radius: 50%; overflow: hidden; border: 4px solid #fdba74; background: #fff7ed; }
    .avatar-preview img { width: 100%; height: 100%; object-fit: cover; }
    .upload-trigger { display: inline-flex; width: fit-content; align-items: center; justify-content: center; padding: 0.85rem 1rem; border-radius: 999px; background: linear-gradient(135deg, #1f2937, #334155); color: #fff; cursor: pointer; font-weight: 700; }
    .upload-trigger input, .hidden-canvas { display: none; }
    .message { margin-top: 1rem; padding: 0.9rem 1rem; border-radius: 14px; }
    .success { background: #f0fdf4; color: #15803d; }
    .error { background: #fef2f2; color: #b91c1c; }
    button { border: none; border-radius: 999px; padding: 0.8rem 1rem; font-weight: 700; cursor: pointer; background: linear-gradient(135deg, #c2410c, #ea580c); color: white; }
    .secondary { background: linear-gradient(135deg, #475569, #64748b); }
    .danger { background: linear-gradient(135deg, #b91c1c, #dc2626); }
    .review-trigger { align-self: flex-end; }
    .user-row, .wishlist-card { padding: 0.9rem; border-radius: 18px; background: #fff7ed; border: 1px solid transparent; }
    .selectable { width: 100%; text-align: left; background: #fff7ed; color: inherit; }
    .selectable:hover { border-color: rgba(194, 65, 12, 0.18); }
    .user-info span, .wishlist-card span, .order-item-info span { color: #6b7280; }
    .review-state { color: #15803d !important; font-weight: 700; }
    .user-actions { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; justify-content: flex-end; }
    .wishlist-grid { grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); }
    .wishlist-card { display: flex; align-items: center; gap: 0.8rem; }
    @media (max-width: 640px) {
      .admin-account-grid { grid-template-columns: 1fr; }
      .profile-card, .manage-card { padding: 1rem; border-radius: 18px; }
      .profile-header, .section-head, .order-head, .order-item, .user-row, .selected-user-head, .paginator, .avatar-stage { flex-direction: column; align-items: flex-start; }
      .user-actions { width: 100%; justify-content: flex-start; }
      button { width: 100%; }
    }
  `]
})
export class ProfileComponent implements OnInit, AfterViewInit {
  private authService = inject(AuthService);
  private userService = inject(UserService);
  private wishlistService = inject(WishlistService);
  private reviewService = inject(ReviewService);
  private fb = inject(FormBuilder);
  cart = inject(CartService);
  @ViewChild('cropCanvas') cropCanvas?: ElementRef<HTMLCanvasElement>;

  auth = this.authService;
  wishlist = this.wishlistService;
  profileMessage: string | null = null;
  profileError: string | null = null;
  accountMessage: string | null = null;
  accountError: string | null = null;
  reviewMessage: string | null = null;
  reviewError: string | null = null;
  myReviews: UserReview[] = [];
  usersState: UserListResponse | null = null;
  selectedUser: UserProfile | null = null;
  selectedReviewOrder: MockOrder | null = null;
  selectedReviewItem: CartItem | null = null;
  profilePreview = this.auth.currentProfileImage() || '';
  currentProfileRating = 0;
  currentProfileReviewCount = 0;
  cropSource = '';
  cropZoom = 1;
  cropOffsetX = 50;
  cropOffsetY = 50;
  private cropImage: HTMLImageElement | null = null;

  profileForm = this.fb.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.minLength(3)]],
    profileImage: ['']
  });

  accountForm = this.fb.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    role: ['user' as UserRole, [Validators.required]]
  });

  reviewForm = this.fb.group({
    rating: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    comment: ['']
  });

  ngOnInit(): void {
    this.loadProfile();
    if (this.auth.hasRole('user')) {
      this.wishlist.load().subscribe();
      this.loadMyReviews();
    }
    if (this.auth.hasRole('admin', 'superadmin')) {
      this.loadUsers();
    }
  }

  ngAfterViewInit(): void {
    if (this.profilePreview) {
      this.profileForm.patchValue({ profileImage: this.profilePreview });
    }
  }

  loadProfile(): void {
    this.authService.getMe().subscribe({
      next: (profile) => {
        this.profilePreview = profile.profileImage;
        this.currentProfileRating = profile.averageRating || 0;
        this.currentProfileReviewCount = profile.reviewCount || 0;
        this.cropSource = '';
        this.profileForm.setValue({
          username: profile.username,
          email: profile.email,
          profileImage: profile.profileImage
        });
      },
      error: (err) => {
        this.profileError = getApiErrorMessage(err, 'Impossibile caricare il profilo.');
      }
    });
  }

  loadMyReviews(): void {
    this.reviewService.getMyReviews().subscribe({
      next: (reviews) => {
        this.myReviews = reviews;
      },
      error: () => {
        this.myReviews = [];
      }
    });
  }

  onProfileImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      this.profileMessage = null;
      this.profileError = 'Seleziona un file immagine valido.';
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const source = typeof reader.result === 'string' ? reader.result : '';
      this.cropSource = source;
      this.cropZoom = 1;
      this.cropOffsetX = 50;
      this.cropOffsetY = 50;

      const image = new Image();
      image.onload = () => {
        this.cropImage = image;
        this.renderCroppedProfile();
      };
      image.src = source;
    };
    reader.onerror = () => {
      this.profileMessage = null;
      this.profileError = 'Impossibile leggere l immagine selezionata.';
    };
    reader.readAsDataURL(file);
  }

  updateCropValue(control: 'zoom' | 'x' | 'y', event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);

    if (control === 'zoom') {
      this.cropZoom = value;
    } else if (control === 'x') {
      this.cropOffsetX = value;
    } else {
      this.cropOffsetY = value;
    }

    this.renderCroppedProfile();
  }

  private renderCroppedProfile(): void {
    if (!this.cropCanvas || !this.cropImage) {
      return;
    }

    const canvas = this.cropCanvas.nativeElement;
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }

    const size = canvas.width;
    const baseScale = Math.max(size / this.cropImage.width, size / this.cropImage.height);
    const scale = baseScale * this.cropZoom;
    const drawWidth = this.cropImage.width * scale;
    const drawHeight = this.cropImage.height * scale;
    const maxX = Math.max(drawWidth - size, 0);
    const maxY = Math.max(drawHeight - size, 0);
    const drawX = -(maxX * (this.cropOffsetX / 100));
    const drawY = -(maxY * (this.cropOffsetY / 100));

    context.clearRect(0, 0, size, size);
    context.save();
    context.beginPath();
    context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    context.closePath();
    context.clip();
    context.drawImage(this.cropImage, drawX, drawY, drawWidth, drawHeight);
    context.restore();

    const output = canvas.toDataURL('image/png');
    this.profilePreview = output;
    this.profileForm.patchValue({ profileImage: output });
    this.profileError = null;
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    const payload = {
      username: this.profileForm.value.username!.trim(),
      email: this.profileForm.value.email!.trim(),
      profileImage: this.profileForm.value.profileImage!.trim()
    };

    this.authService.updateProfile(payload).subscribe({
      next: (profile) => {
        this.profilePreview = profile.profileImage;
        this.profileMessage = 'Profilo aggiornato con successo.';
        this.profileError = null;
      },
      error: (err) => {
        this.profileMessage = null;
        this.profileError = getApiErrorMessage(err, 'Aggiornamento profilo non riuscito.');
      }
    });
  }

  startReview(order: MockOrder, item: CartItem): void {
    this.selectedReviewOrder = order;
    this.selectedReviewItem = item;
    this.reviewMessage = null;
    this.reviewError = null;
    const existingReview = this.findReview(item.productId);
    this.reviewForm.reset({
      rating: existingReview?.rating || 5,
      comment: existingReview?.comment || ''
    });
  }

  cancelReview(): void {
    this.selectedReviewOrder = null;
    this.selectedReviewItem = null;
    this.reviewMessage = null;
    this.reviewError = null;
  }

  submitReview(): void {
    if (!this.selectedReviewItem || this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      return;
    }

    this.reviewService.saveProductReview(this.selectedReviewItem.productId, {
      rating: Number(this.reviewForm.value.rating),
      comment: this.reviewForm.value.comment?.trim() || ''
    }).subscribe({
      next: () => {
        this.reviewMessage = 'Recensione salvata con successo.';
        this.reviewError = null;
        this.loadProfile();
        this.loadMyReviews();
      },
      error: (err) => {
        this.reviewMessage = null;
        this.reviewError = getApiErrorMessage(err, 'Non puoi recensire questo articolo oppure il salvataggio non e riuscito.');
      }
    });
  }

  createAccount(): void {
    if (this.accountForm.invalid) {
      this.accountForm.markAllAsTouched();
      return;
    }

    const payload = {
      username: this.accountForm.value.username!.trim(),
      email: this.accountForm.value.email!.trim(),
      password: this.accountForm.value.password!.trim(),
      role: this.accountForm.value.role!
    };

    this.userService.createUser(payload).subscribe({
      next: () => {
        this.accountMessage = 'Account creato con successo.';
        this.accountError = null;
        this.accountForm.reset({ username: '', email: '', password: '', role: 'user' });
        this.loadUsers();
      },
      error: (err) => {
        this.accountMessage = null;
        this.accountError = getApiErrorMessage(err, 'Creazione account non riuscita.');
      }
    });
  }

  loadUsers(page = 1): void {
    if (!this.auth.hasRole('admin', 'superadmin')) {
      return;
    }

    const pageSize = this.auth.hasRole('superadmin') ? 5 : 3;
    this.userService.getUsers(page, pageSize).subscribe({
      next: (response) => {
        this.usersState = response;
        if (response.items.length && !this.selectedUser) {
          this.selectedUser = response.items[0];
        }
      },
      error: (err) => {
        this.accountError = getApiErrorMessage(err, 'Impossibile caricare gli account.');
      }
    });
  }

  selectUser(user: UserProfile): void {
    this.selectedUser = user;
  }

  changePage(direction: number): void {
    if (!this.usersState) {
      return;
    }
    this.loadUsers(this.usersState.page + direction);
  }

  deleteAccount(user: UserProfile): void {
    this.userService.deleteUser(user.id).subscribe({
      next: () => {
        this.accountMessage = `Account ${user.username} eliminato.`;
        this.accountError = null;
        if (this.selectedUser?.id === user.id) {
          this.selectedUser = null;
        }
        this.loadUsers(this.usersState?.page || 1);
      },
      error: (err) => {
        this.accountMessage = null;
        this.accountError = getApiErrorMessage(err, 'Eliminazione account non riuscita.');
      }
    });
  }

  findReview(productId: number): UserReview | undefined {
    return this.myReviews.find((review) => review.productId === productId);
  }

  hasReviewed(productId: number): boolean {
    return !!this.findReview(productId);
  }

  reviewSummary(productId: number): string {
    const review = this.findReview(productId);
    return review ? `${review.rating}/5` : '';
  }
}
