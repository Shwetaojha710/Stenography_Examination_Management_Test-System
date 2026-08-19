import { Injectable, inject } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Injectable({
  providedIn: 'root'
})
export class CandidateAuthGuard implements CanActivate {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  canActivate(): boolean | UrlTree {
    if (this.authService.isCandidate()) {
      return true;
    }

    if (this.authService.isAdmin()) {
      return this.router.createUrlTree(['/admin/dashboard']);
    }

    return this.router.createUrlTree(['/candidate/login']);
  }
}
