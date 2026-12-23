import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { HeroComponent } from './hero.component';
import { CabinetSettingsService } from '../../services/cabinet-settings.service';
import { AuthService } from '../../services/auth.service';

describe('HeroComponent', () => {
  function setup(patient: boolean) {
    TestBed.configureTestingModule({
      imports: [HeroComponent],
      providers: [
        provideRouter([]),
        { provide: CabinetSettingsService, useValue: { settings$: new BehaviorSubject({}), formatLocationDisplay: () => '', getImageUrl: () => 'assets/hero-dentist.png' } },
        { provide: AuthService, useValue: { isLoggedIn: () => patient, hasRole: () => patient } }
      ]
    });
    const fixture = TestBed.createComponent(HeroComponent);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('.btn-primary') as HTMLAnchorElement;
  }

  it("ne répète pas « Prendre rendez-vous » et invite le visiteur à créer son compte", () => {
    const button = setup(false);
    expect(button.textContent).toContain('Créer mon compte patient');
    expect(button.getAttribute('href')).toBe('/inscription');
  });

  it('mène le patient connecté à son espace', () => {
    const button = setup(true);
    expect(button.textContent).toContain('Mon espace patient');
    expect(button.getAttribute('href')).toBe('/mon-dossier');
  });
});
