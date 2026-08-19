import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { Router, provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { AuthService } from './core/services/auth.service';

class AuthServiceStub {
  isAdmin = () => false;
  isCandidate = () => false;
}

describe('App routes', () => {
  let router: Router;
  let auth: AuthServiceStub;

  beforeEach(async () => {
    auth = new AuthServiceStub();

    await TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideAnimationsAsync(),
        { provide: AuthService, useValue: auth }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  it('redirects the root path to candidate login', async () => {
    await router.navigateByUrl('/');
    expect(router.url).toBe('/candidate/login');
  });

  it('exposes public login routes', async () => {
    await router.navigateByUrl('/admin/login');
    expect(router.url).toBe('/admin/login');

    await router.navigateByUrl('/candidate/login');
    expect(router.url).toBe('/candidate/login');
  });

  it('sends unauthenticated users away from admin and candidate exam pages', async () => {
    await router.navigateByUrl('/admin/dashboard');
    expect(router.url).toBe('/admin/login');

    await router.navigateByUrl('/candidate/profile');
    expect(router.url).toBe('/candidate/login');

    await router.navigateByUrl('/candidate/dictation');
    expect(router.url).toBe('/candidate/login');
  });

  it('keeps admins out of candidate exam routes', async () => {
    auth.isAdmin = () => true;
    auth.isCandidate = () => false;

    await router.navigateByUrl('/candidate/dictation');
    expect(router.url).toBe('/admin/dashboard');
  });

  it('keeps candidates out of admin routes', async () => {
    auth.isAdmin = () => false;
    auth.isCandidate = () => true;

    await router.navigateByUrl('/admin/dashboard');
    expect(router.url).toBe('/candidate/profile');
  });
});
