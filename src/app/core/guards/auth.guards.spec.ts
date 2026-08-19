import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { AdminAuthGuard } from './admin-auth.guard';
import { CandidateAuthGuard } from './candidate-auth.guard';
import { AuthService } from '../services/auth.service';

class AuthServiceStub {
  isAdmin = () => false;
  isCandidate = () => false;
}

describe('Auth guards', () => {
  let auth: AuthServiceStub;
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    auth = new AuthServiceStub();
    router = jasmine.createSpyObj('Router', ['createUrlTree']);
    router.createUrlTree.and.callFake((commands: string[]) => commands.join('/') as unknown as UrlTree);

    TestBed.configureTestingModule({
      providers: [
        AdminAuthGuard,
        CandidateAuthGuard,
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router }
      ]
    });
  });

  it('AdminAuthGuard allows admins and redirects candidates to the candidate app', () => {
    const guard = TestBed.inject(AdminAuthGuard);

    auth.isAdmin = () => true;
    expect(guard.canActivate()).toBeTrue();

    auth.isAdmin = () => false;
    auth.isCandidate = () => true;
    guard.canActivate();
    expect(router.createUrlTree).toHaveBeenCalledWith(['/candidate/profile']);
  });

  it('CandidateAuthGuard allows candidates and redirects admins to the admin dashboard', () => {
    const guard = TestBed.inject(CandidateAuthGuard);

    auth.isCandidate = () => true;
    expect(guard.canActivate()).toBeTrue();

    auth.isCandidate = () => false;
    auth.isAdmin = () => true;
    guard.canActivate();
    expect(router.createUrlTree).toHaveBeenCalledWith(['/admin/dashboard']);
  });

  it('sends unauthenticated users to the matching login page', () => {
    TestBed.inject(AdminAuthGuard).canActivate();
    expect(router.createUrlTree).toHaveBeenCalledWith(['/admin/login']);

    TestBed.inject(CandidateAuthGuard).canActivate();
    expect(router.createUrlTree).toHaveBeenCalledWith(['/candidate/login']);
  });
});
