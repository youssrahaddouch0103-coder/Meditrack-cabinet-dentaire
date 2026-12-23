import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AdminResetPasswordComponent } from './admin-reset-password.component';
import { AuthService } from '../../../services/auth.service';

describe('AdminResetPasswordComponent (MTD-60)', () => {
  let auth: { resetPassword: jasmine.Spy };

  function setup() {
    auth = { resetPassword: jasmine.createSpy('resetPassword') };
    TestBed.configureTestingModule({
      imports: [AdminResetPasswordComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParams: { token: 'a'.repeat(64) } } } }
      ]
    });
    const fixture = TestBed.createComponent(AdminResetPasswordComponent);
    fixture.detectChanges();
    return fixture;
  }

  it("refuse avant l'envoi un mot de passe de moins de 8 caractères, comme l'API", () => {
    const fixture = setup();
    const c = fixture.componentInstance;
    c.resetForm.setValue({ newPassword: 'abc123', confirmPassword: 'abc123' });
    c.onSubmit();
    fixture.detectChanges();
    expect(auth.resetPassword).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('entre 8 et 128 caractères');
  });

  it('envoie un mot de passe conforme', () => {
    const fixture = setup();
    const c = fixture.componentInstance;
    auth.resetPassword.and.returnValue(of({ message: 'Mot de passe modifié' }));
    c.resetForm.setValue({ newPassword: 'Nouveau123!', confirmPassword: 'Nouveau123!' });
    c.onSubmit();
    expect(auth.resetPassword).toHaveBeenCalledWith('a'.repeat(64), 'Nouveau123!');
    expect(c.successMessage).toBe('Mot de passe modifié');
  });

  it("affiche le détail de validation renvoyé par l'API", () => {
    const fixture = setup();
    const c = fixture.componentInstance;
    auth.resetPassword.and.returnValue(throwError(() => ({ status: 400, error: { message: 'Données invalides', details: [{ field: 'password', message: 'Le mot de passe doit contenir entre 8 et 128 caractères' }] } })));
    c.resetForm.setValue({ newPassword: 'Nouveau123!', confirmPassword: 'Nouveau123!' });
    c.onSubmit();
    expect(c.errorMessage).toBe('Le mot de passe doit contenir entre 8 et 128 caractères');
  });
});
