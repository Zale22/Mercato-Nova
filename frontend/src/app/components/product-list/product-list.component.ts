import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { CatalogAttribute, Product, ProductService, Tag } from '../../services/product.service';
import { AuthService } from '../../services/auth.service';
import { ProductModalComponent } from '../product-modal/product-modal.component';
import { CartService } from '../../services/cart.service';
import { getApiErrorMessage } from '../../utils/api-error';
import { WishlistService } from '../../services/wishlist.service';
import { StarRatingComponent } from '../star-rating/star-rating.component';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ProductModalComponent, StarRatingComponent],
  templateUrl: './product-list.component.html',
  styleUrl: './product-list.component.css'
})
export class ProductListComponent implements OnInit, OnDestroy {
  private productService = inject(ProductService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private destroy$ = new Subject<void>();
  auth = inject(AuthService);
  cart = inject(CartService);
  wishlist = inject(WishlistService);

  products: Product[] = [];
  tags: Tag[] = [];
  colors: CatalogAttribute[] = [];
  materials: CatalogAttribute[] = [];
  loading = false;
  error: string | null = null;
  success: string | null = null;
  imageGenerationError: string | null = null;
  editingProductId: number | null = null;
  selectedProduct: Product | null = null;
  imagePreview: string | null = null;
  imageGenerationLoading = false;
  manageMode = this.route.snapshot.data['manageMode'] === true;
  userPromotionsMode = this.route.snapshot.data['userPromotionsMode'] === true;
  cartNotice: string | null = null;

  filtersForm = this.fb.group({
    q: [''],
    discounted: [this.userPromotionsMode],
    tagIds: this.fb.nonNullable.control<number[]>([]),
    colorIds: this.fb.nonNullable.control<number[]>([]),
    materialIds: this.fb.nonNullable.control<number[]>([])
  });

  productForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    description: ['', [Validators.required, Validators.minLength(10)]],
    price: [0, [Validators.required, Validators.min(0.01)]],
    stock: [0, [Validators.required, Validators.min(0)]],
    image: ['', [Validators.required]],
    colorId: [null as number | null, [Validators.required]],
    materialId: [null as number | null, [Validators.required]],
    tagIds: this.fb.nonNullable.control<number[]>([])
  });

  colorForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    hex: ['']
  });

  materialForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]]
  });

  ngOnInit(): void {
    this.loadCatalogFilters();
    this.loadProducts();
    if (this.auth.hasRole('user')) {
      this.wishlist.load().subscribe();
    }

    this.filtersForm.controls.q.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.loadProducts());

    this.filtersForm.controls.discounted.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.loadProducts());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadCatalogFilters(): void {
    this.productService.getCatalogFilters().subscribe({
      next: (response) => {
        this.tags = response.tags;
        this.colors = response.colors;
        this.materials = response.materials;
      },
      error: (err) => this.error = getApiErrorMessage(err, 'Impossibile caricare i filtri catalogo.')
    });
  }

  loadProducts(): void {
    this.loading = true;
    this.error = null;

    this.productService.getProducts({
      q: this.filtersForm.value.q || '',
      discounted: !!this.filtersForm.value.discounted,
      tagIds: this.filtersForm.value.tagIds || [],
      colorIds: this.filtersForm.value.colorIds || [],
      materialIds: this.filtersForm.value.materialIds || []
    }).subscribe({
      next: (products) => {
        this.products = products;
        this.cart.refreshProductStock(products);
        this.loading = false;

        const editId = Number(this.route.snapshot.queryParamMap.get('edit'));
        if (this.manageMode && editId) {
          const productToEdit = this.products.find((product) => product.id === editId);
          if (productToEdit) {
            this.startEdit(productToEdit);
          }
        }
      },
      error: (err) => {
        this.error = getApiErrorMessage(err, 'Impossibile caricare i prodotti.');
        this.loading = false;
      }
    });
  }

  openDetails(product: Product): void {
    this.selectedProduct = product;
  }

  closeDetails(): void {
    this.selectedProduct = null;
  }

  goToManage(product: Product): void {
    this.router.navigate(['/manage-products'], { queryParams: { edit: product.id } });
  }

  addToCart(product: Product): void {
    const result = this.cart.addProduct(product);
    this.error = null;
    this.success = result ? null : `${product.name} aggiunto al carrello.`;
    this.cartNotice = result;
  }

  toggleWishlist(product: Product): void {
    const request$ = this.wishlist.isWishlisted(product.id)
      ? this.wishlist.remove(product.id)
      : this.wishlist.add(product.id);

    request$.subscribe({
      next: () => {
        this.success = this.wishlist.isWishlisted(product.id)
          ? `${product.name} aggiunto alla wishlist.`
          : `${product.name} rimosso dalla wishlist.`;
        this.error = null;
        this.wishlist.load().subscribe();
      },
      error: (err) => {
        this.success = null;
        this.error = getApiErrorMessage(err, 'Operazione wishlist non riuscita.');
      }
    });
  }

  onSubmit(): void {
    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    const productPayload = {
      name: this.productForm.value.name!.trim(),
      description: this.productForm.value.description!.trim(),
      price: Number(this.productForm.value.price),
      stock: Number(this.productForm.value.stock),
      image: this.productForm.value.image!.trim(),
      colorId: Number(this.productForm.value.colorId),
      materialId: Number(this.productForm.value.materialId),
      tagIds: this.productForm.value.tagIds || []
    };

    const request$ = this.editingProductId
      ? this.productService.updateProduct(this.editingProductId, productPayload)
      : this.productService.createProduct(productPayload);

    request$.subscribe({
      next: () => {
        this.success = this.editingProductId ? 'Prodotto aggiornato con successo.' : 'Prodotto creato con successo.';
        this.error = null;
        this.cancelEdit();
        this.loadCatalogFilters();
        this.loadProducts();
      },
      error: (err) => {
        this.success = null;
        this.error = getApiErrorMessage(err, 'Operazione non riuscita.');
      }
    });
  }

  createColor(): void {
    if (this.colorForm.invalid) {
      this.colorForm.markAllAsTouched();
      return;
    }

    this.productService.createColor({
      name: this.colorForm.value.name!.trim(),
      hex: this.colorForm.value.hex?.trim() || null
    }).subscribe({
      next: () => {
        this.colorForm.reset({ name: '', hex: '' });
        this.success = 'Colore creato con successo.';
        this.loadCatalogFilters();
      },
      error: (err) => this.error = getApiErrorMessage(err, 'Creazione colore non riuscita.')
    });
  }

  createMaterial(): void {
    if (this.materialForm.invalid) {
      this.materialForm.markAllAsTouched();
      return;
    }

    this.productService.createMaterial({
      name: this.materialForm.value.name!.trim()
    }).subscribe({
      next: () => {
        this.materialForm.reset({ name: '' });
        this.success = 'Materiale creato con successo.';
        this.loadCatalogFilters();
      },
      error: (err) => this.error = getApiErrorMessage(err, 'Creazione materiale non riuscita.')
    });
  }

  generateImageWithAi(): void {
    const name = this.productForm.value.name?.trim() || '';
    const description = this.productForm.value.description?.trim() || '';

    if (name.length < 3 || description.length < 10) {
      this.imageGenerationError = 'Inserisci nome e descrizione validi prima di generare l immagine.';
      return;
    }

    this.imageGenerationLoading = true;
    this.imageGenerationError = null;
    this.success = null;

    this.productService.generateProductImage({ name, description }).subscribe({
      next: ({ image }) => {
        this.productForm.patchValue({ image });
        this.imagePreview = image;
        this.imageGenerationLoading = false;
        this.error = null;
        this.success = 'Immagine generata con AI e pronta per il salvataggio.';
      },
      error: (err) => {
        this.imageGenerationLoading = false;
        this.success = null;
        this.imageGenerationError = getApiErrorMessage(err, 'Generazione immagine non riuscita.');
      }
    });
  }

  startEdit(product: Product): void {
    this.editingProductId = product.id;
    this.success = null;
    this.error = null;
    this.imagePreview = product.image;
    this.productForm.setValue({
      name: product.name,
      description: product.description,
      price: product.originalPrice,
      stock: product.stock,
      image: product.image,
      colorId: product.color?.id || null,
      materialId: product.material?.id || null,
      tagIds: product.tags.map((tag) => tag.id)
    });
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      this.success = null;
      this.error = 'Seleziona un file immagine valido.';
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      this.productForm.patchValue({ image: result });
      this.imagePreview = result;
      this.imageGenerationError = null;
      this.error = null;
    };
    reader.onerror = () => {
      this.success = null;
      this.error = 'Impossibile leggere l immagine selezionata.';
    };
    reader.readAsDataURL(file);
  }

  toggleMultiValue(controlName: 'tagIds' | 'colorIds' | 'materialIds', id: number, checked: boolean): void {
    const current = new Set(this.filtersForm.value[controlName] || []);
    if (checked) {
      current.add(id);
    } else {
      current.delete(id);
    }
    this.filtersForm.patchValue({ [controlName]: [...current] });
    this.loadProducts();
  }

  toggleProductTag(tagId: number, checked: boolean): void {
    const current = new Set(this.productForm.value.tagIds || []);
    if (checked) {
      current.add(tagId);
    } else {
      current.delete(tagId);
    }
    this.productForm.patchValue({ tagIds: [...current] });
  }

  cancelEdit(): void {
    this.editingProductId = null;
    this.imagePreview = null;
    this.imageGenerationError = null;
    this.imageGenerationLoading = false;
    this.router.navigate([], { queryParams: {} });
    this.productForm.reset({
      name: '',
      description: '',
      price: 0,
      stock: 0,
      image: '',
      colorId: null,
      materialId: null,
      tagIds: []
    });
  }

  deleteProduct(id: number): void {
    this.productService.deleteProduct(id).subscribe({
      next: () => {
        this.success = 'Prodotto eliminato con successo.';
        this.error = null;
        if (this.editingProductId === id) {
          this.cancelEdit();
        }
        this.loadCatalogFilters();
        this.loadProducts();
      },
      error: (err) => {
        this.success = null;
        this.error = getApiErrorMessage(err, 'Eliminazione non riuscita.');
      }
    });
  }

  displayPrice(product: Product): number {
    return product.finalPrice || product.originalPrice || product.price;
  }
}
