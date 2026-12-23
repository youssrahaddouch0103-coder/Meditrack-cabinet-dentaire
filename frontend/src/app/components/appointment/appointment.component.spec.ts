import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { AppointmentComponent } from './appointment.component';
import { CabinetSettingsService } from '../../services/cabinet-settings.service';
import { AuthService } from '../../services/auth.service';

describe('AppointmentComponent (accueil)', () => {
  function setup(patient: boolean) {
    TestBed.configureTestingModule({
      imports: [AppointmentComponent],
      providers: [
        provideRouter([]),
        { provide: CabinetSettingsService, useValue: {
          settings$: new BehaviorSubject({}), formatPhoneRaw: () => '', formatWhatsAppLink: () => '', formatLocationDisplay: () => ''
        } },
        { provide: AuthService, useValue: { isLoggedIn: () => patient, hasRole: () => patient } }
      ]
    });
    const fixture = TestBed.createComponent(AppointmentComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('invite un visiteur à se connecter ou à créer son compte pour réserver', () => {
    const el = setup(false);
    const links = Array.from(el.querySelectorAll('.cta-actions a')).map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/admin/connexion', '/inscription']);
    expect(el.querySelector('form')).toBeNull();
  });

  it('mène un patient connecté directement à son espace', () => {
    const el = setup(true);
    const links = Array.from(el.querySelectorAll('.cta-actions a')).map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/mon-dossier']);
  });
});
