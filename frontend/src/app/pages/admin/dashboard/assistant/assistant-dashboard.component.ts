import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { StockService, Supply } from '../../../../services/stock.service';

/** Accueil de l'assistant(e) : fournitures à réapprovisionner et accès rapide aux dossiers. */
@Component({
  selector: 'app-assistant-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="assistant-dashboard">
      <h1>Bonjour</h1>
      <p class="subtitle">Votre espace assistant(e) : stock du cabinet et dossiers patients.</p>

      <div class="cards">
        <section class="card" [class.alert]="low.length > 0">
          <header>
            <span class="material-symbols-outlined">inventory_2</span>
            <h2>Stock</h2>
          </header>
          <p class="state" *ngIf="loading">Chargement du stock…</p>
          <p class="state error" *ngIf="error">{{ error }}</p>
          <ng-container *ngIf="!loading && !error">
            <p class="count" *ngIf="low.length; else ok">
              <strong>{{ low.length }}</strong> fourniture{{ low.length > 1 ? 's' : '' }} sous le seuil minimal
            </p>
            <ng-template #ok><p class="count">Aucune fourniture sous le seuil minimal.</p></ng-template>
            <ul *ngIf="low.length">
              <li *ngFor="let s of low">{{ s.name }} : {{ s.quantity }} / {{ s.minimumQuantity }}</li>
            </ul>
            <p class="total">{{ total }} fourniture{{ total > 1 ? 's' : '' }} suivie{{ total > 1 ? 's' : '' }}</p>
          </ng-container>
          <a routerLink="/admin/stock" class="btn">Gérer le stock</a>
        </section>

        <section class="card">
          <header>
            <span class="material-symbols-outlined">folder_shared</span>
            <h2>Dossiers patients</h2>
          </header>
          <p class="count">Recherchez un patient par son nom ou son numéro de dossier et consultez sa fiche.</p>
          <a routerLink="/admin/patients" class="btn">Rechercher un dossier</a>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .assistant-dashboard { display: flex; flex-direction: column; gap: 8px; }
    h1 { margin: 0; font-size: 2rem; color: #0f172a; }
    .subtitle { margin: 0 0 16px; color: #64748b; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-top: 4px solid #0369a1; border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 10px; }
    .card.alert { border-top-color: #dc2626; }
    header { display: flex; align-items: center; gap: 10px; color: #0369a1; }
    .card.alert header { color: #dc2626; }
    h2 { margin: 0; font-size: 1.15rem; color: #0f172a; }
    .count { margin: 0; color: #334155; }
    .count strong { font-size: 1.6rem; color: #dc2626; }
    ul { margin: 0; padding-left: 20px; color: #334155; }
    .total, .state { margin: 0; color: #64748b; font-size: 0.9rem; }
    .state.error { color: #b91c1c; }
    .btn { margin-top: auto; align-self: flex-start; padding: 10px 16px; border-radius: 10px; background: #0369a1; color: #fff; text-decoration: none; font-weight: 700; }
  `]
})
export class AssistantDashboardComponent implements OnInit {
  low: Supply[] = [];
  total = 0;
  loading = true;
  error = '';

  constructor(private stock: StockService) {}

  ngOnInit(): void {
    this.stock.list().subscribe({
      next: (supplies) => {
        this.total = supplies.length;
        this.low = supplies.filter((s) => s.belowMinimum);
        this.loading = false;
      },
      error: () => {
        this.error = 'Impossible de charger le stock.';
        this.loading = false;
      }
    });
  }
}
