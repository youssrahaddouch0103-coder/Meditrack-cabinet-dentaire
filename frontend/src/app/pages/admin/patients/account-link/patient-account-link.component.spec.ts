import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { PatientAccountLinkComponent } from './patient-account-link.component';
import { PatientService } from '../../../../services/patient.service';

const account = { id: 'u1', firstName: 'Sara', lastName: 'Alaoui', email: 'sara@example.com' };

function setup(service: Partial<PatientService>) {
  TestBed.configureTestingModule({ imports: [PatientAccountLinkComponent], providers: [{ provide: PatientService, useValue: service }] });
  const fixture = TestBed.createComponent(PatientAccountLinkComponent);
  fixture.componentInstance.patientId = 'p1';
  fixture.detectChanges();
  return fixture;
}

describe('PatientAccountLinkComponent', () => {
  it('affiche le compte déjà rattaché', () => {
    const fixture = setup({ getAccount: () => of(account) });
    expect(fixture.nativeElement.textContent).toContain('sara@example.com');
  });

  it("rattache un compte par son e-mail", () => {
    const link = jasmine.createSpy('linkAccount').and.returnValue(of(account));
    const fixture = setup({ getAccount: () => of(null), linkAccount: link });
    fixture.componentInstance.email = ' sara@example.com ';
    fixture.componentInstance.link();
    expect(link).toHaveBeenCalledWith('p1', 'sara@example.com');
    expect(fixture.componentInstance.account).toEqual(account);
  });

  it("affiche le message de l'API en cas de refus", () => {
    const fixture = setup({ getAccount: () => of(null), linkAccount: () => throwError(() => ({ error: { message: 'Aucun compte patient avec cette adresse e-mail' } })) });
    fixture.componentInstance.email = 'x@y.ma';
    fixture.componentInstance.link();
    expect(fixture.componentInstance.error).toBe('Aucun compte patient avec cette adresse e-mail');
  });

  it('détache le compte', () => {
    const fixture = setup({ getAccount: () => of(account), unlinkAccount: () => of(undefined) });
    fixture.componentInstance.unlink();
    expect(fixture.componentInstance.account).toBeNull();
  });
});
