import { Injectable, inject } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Injectable({
  providedIn: 'root'
})
export class AdminAuthGuard implements CanActivate {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  canActivate(): boolean | UrlTree {
    if (this.authService.isAdmin()) {
      return true;
    }

    if (this.authService.isCandidate()) {
      return this.router.createUrlTree(['/candidate/profile']);
    }

    return this.router.createUrlTree(['/admin/login']);
  }
}
