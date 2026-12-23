import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AssistantDashboardComponent } from './assistant-dashboard.component';
import { StockService } from '../../../../services/stock.service';

describe('AssistantDashboardComponent', () => {
  function setup(result: any) {
    TestBed.configureTestingModule({
      imports: [AssistantDashboardComponent],
      providers: [provideRouter([]), { provide: StockService, useValue: { list: () => result } }]
    });
    const fixture = TestBed.createComponent(AssistantDashboardComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('signale les fournitures sous le seuil minimal', () => {
    const el = setup(of([
      { id: '1', name: 'Gants nitrile', quantity: 2, minimumQuantity: 10, belowMinimum: true, revision: 0 },
      { id: '2', name: 'Masques', quantity: 50, minimumQuantity: 20, belowMinimum: false, revision: 0 }
    ]));
    expect(el.querySelector('.card.alert')).not.toBeNull();
    expect(el.textContent).toContain('1 fourniture sous le seuil minimal');
    expect(el.querySelectorAll('li').length).toBe(1);
    expect(el.textContent).toContain('Gants nitrile : 2 / 10');
  });

  it("indique quand le stock n'a pas pu être chargé", () => {
    const el = setup(throwError(() => ({ status: 500 })));
    expect(el.textContent).toContain('Impossible de charger le stock.');
  });
});
