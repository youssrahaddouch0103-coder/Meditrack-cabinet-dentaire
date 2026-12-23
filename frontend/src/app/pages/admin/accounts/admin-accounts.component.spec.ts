import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdminAccountsComponent } from './admin-accounts.component';
import { UserAdminService } from '../../../services/user-admin.service';
import { AuthService } from '../../../services/auth.service';

const users = () => [
  { id: 'me', firstName: 'Admin', lastName: 'MediTrack', email: 'admin@meditrack.local', role: 'admin' as const, active: true },
  { id: 'u2', firstName: 'Salma', lastName: 'Idrissi', email: 'assistant@meditrack.ma', role: 'assistant' as const, active: true }
];

describe('AdminAccountsComponent', () => {
  let service: jasmine.SpyObj<UserAdminService>;

  function setup() {
    service = jasmine.createSpyObj<UserAdminService>('UserAdminService', ['list', 'setRole', 'setActive']);
    service.list.and.returnValue(of(users()));
    TestBed.configureTestingModule({
      imports: [AdminAccountsComponent],
      providers: [{ provide: UserAdminService, useValue: service }, { provide: AuthService, useValue: { getUser: () => ({ id: 'me' }) } }]
    });
    const fixture = TestBed.createComponent(AdminAccountsComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('liste les comptes et protège le compte connecté', async () => {
    const fixture = setup();
    await fixture.whenStable();
    fixture.detectChanges();
    const rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('(vous)');
    expect(rows[0].querySelector('button').disabled).toBeTrue();
    expect(rows[1].querySelector('button').disabled).toBeFalse();
  });

  it('change le rôle et désactive un compte', () => {
    const fixture = setup();
    const c = fixture.componentInstance;
    const salma = c.users[1];
    service.setRole.and.returnValue(of({ ...salma, role: 'dentiste' }));
    c.changeRole(salma, 'dentiste');
    expect(service.setRole).toHaveBeenCalledWith('u2', 'dentiste');
    expect(salma.role).toBe('dentiste');
    service.setActive.and.returnValue(of({ ...salma, active: false }));
    c.toggle(salma);
    expect(service.setActive).toHaveBeenCalledWith('u2', false);
    expect(salma.active).toBeFalse();
    expect(c.message).toContain('désactivé');
  });

  it("affiche l'erreur de l'API et recharge la liste", () => {
    const fixture = setup();
    const c = fixture.componentInstance;
    service.setActive.and.returnValue(throwError(() => ({ error: { message: 'Utilisateur introuvable' } })));
    c.toggle(c.users[1]);
    expect(c.error).toBe('Utilisateur introuvable');
    expect(service.list).toHaveBeenCalledTimes(2);
  });
});
