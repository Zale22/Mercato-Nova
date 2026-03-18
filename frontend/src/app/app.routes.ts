import { Routes } from '@angular/router';
import { authGuard } from './auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'products', pathMatch: 'full' },
  {
    path: 'products',
    loadComponent: () => import('./components/product-list/product-list.component').then((m) => m.ProductListComponent)
  },
  {
    path: 'manage-products',
    canActivate: [authGuard],
    data: { manageMode: true, roles: ['admin', 'superadmin'] },
    loadComponent: () => import('./components/product-list/product-list.component').then((m) => m.ProductListComponent)
  },
  {
    path: 'promotions',
    canActivate: [authGuard],
    data: { userPromotionsMode: true, roles: ['user'] },
    loadComponent: () => import('./components/product-list/product-list.component').then((m) => m.ProductListComponent)
  },
  {
    path: 'apply-promotions',
    canActivate: [authGuard],
    data: { roles: ['admin', 'superadmin'] },
    loadComponent: () => import('./components/promotions/promotions.component').then((m) => m.PromotionsComponent)
  },
  {
    path: 'admin-dashboard',
    canActivate: [authGuard],
    data: { roles: ['admin', 'superadmin'] },
    loadComponent: () => import('./components/admin-dashboard/admin-dashboard.component').then((m) => m.AdminDashboardComponent)
  },
  {
    path: 'cart',
    loadComponent: () => import('./components/cart/cart.component').then((m) => m.CartComponent)
  },
  {
    path: 'checkout',
    canActivate: [authGuard],
    loadComponent: () => import('./components/checkout/checkout.component').then((m) => m.CheckoutComponent)
  },
  {
    path: 'checkout-success',
    canActivate: [authGuard],
    loadComponent: () => import('./components/checkout-success/checkout-success.component').then((m) => m.CheckoutSuccessComponent)
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    loadComponent: () => import('./components/profile/profile.component').then((m) => m.ProfileComponent)
  },
  {
    path: 'login',
    loadComponent: () => import('./components/login/login.component').then((m) => m.LoginComponent)
  },
  {
    path: 'register',
    loadComponent: () => import('./components/register/register.component').then((m) => m.RegisterComponent)
  },
  {
    path: 'verify-email',
    loadComponent: () => import('./components/verify-email/verify-email.component').then((m) => m.VerifyEmailComponent)
  }
];
