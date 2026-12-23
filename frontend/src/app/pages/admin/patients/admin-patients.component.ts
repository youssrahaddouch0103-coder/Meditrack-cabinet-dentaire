import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, Subscription, debounceTime, distinctUntilChanged } from 'rxjs';
import { PatientService } from '../../../services/patient.service';
import { PatientSummary } from '../../../models/patient.model';
import { AuthService } from '../../../services/auth.service';
import { NewPatientFormComponent } from './new-patient/new-patient-form.component';

@Component({
  selector: 'app-admin-patients',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NewPatientFormComponent],
  template: `
    <div class="patients-page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Dossiers patients</h1>
          <p class="page-subtitle">Recherchez un patient par son nom ou son numéro de dossier</p>
        </div>
        <button type="button" class="btn-new" *ngIf="canCreate && !creating" (click)="creating = true">
          <span class="material-symbols-outlined">person_add</span> Nouveau dossier
        </button>
      </div>

      <app-new-patient-form *ngIf="creating" (cancel)="creating = false"></app-new-patient-form>

      <div class="search-card">
        <span class="material-symbols-outlined">search</span>
        <input
          type="search"
          [(ngModel)]="search"
          (ngModelChange)="search$.next($event)"
          placeholder="Nom, prénom ou n° de dossier (ex. P-000012)"
          aria-label="Rechercher un patient" />
      </div>

      <div class="alert-banner error" *ngIf="errorMessage">
        <span class="material-symbols-outlined">error</span>
        <span>{{ errorMessage }}</span>
      </div>

      <div class="table-card">
        <p class="state" *ngIf="isLoading">Chargement des dossiers…</p>
        <p class="state" *ngIf="!isLoading && !errorMessage && patients.length === 0">
          {{ search ? 'Aucun dossier ne correspond à votre recherche.' : 'Aucun dossier patient pour le moment.' }}
        </p>

        <table class="patients-table" *ngIf="!isLoading && patients.length > 0">
          <thead>
            <tr>
              <th>N° dossier</th>
              <th>Patient</th>
              <th>Naissance</th>
              <th>Contact</th>
              <th>Allergies</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let p of patients">
              <td class="file-number">{{ p.fileNumber || '—' }}</td>
              <td class="name">{{ p.lastName | uppercase }} {{ p.firstName }}</td>
              <td>{{ p.birthDate | date: 'dd/MM/yyyy' }}</td>
              <td>{{ p.phone || p.email }}</td>
              <td>
                <span class="allergy-badge" *ngIf="p.allergies.length > 0">
                  <span class="material-symbols-outlined">warning</span>{{ p.allergies.length }}
                </span>
                <span class="muted" *ngIf="p.allergies.length === 0">Aucune</span>
              </td>
              <td><a class="btn-open" [routerLink]="['/admin/patients', p.id]">Ouvrir</a></td>
            </tr>
          </tbody>
        </table>

        <div class="pagination" *ngIf="pages > 1">
          <button type="button" (click)="goTo(page - 1)" [disabled]="page <= 1 || isLoading">Précédent</button>
          <span>Page {{ page }} / {{ pages }} · {{ total }} dossiers</span>
          <button type="button" (click)="goTo(page + 1)" [disabled]="page >= pages || isLoading">Suivant</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .btn-new { display: inline-flex; align-items: center; gap: 6px; padding: 10px 16px; border: none; border-radius: 10px; background: #0369a1; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .patients-page { display: flex; flex-direction: column; gap: 20px; }
    .page-title { font-size: 1.8rem; font-weight: 800; color: #0f172a; margin: 0 0 6px; }
    .page-subtitle { font-size: 0.95rem; color: #64748b; margin: 0; }
    .search-card { display: flex; align-items: center; gap: 10px; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px 16px; color: #64748b; }
    .search-card input { flex: 1; border: none; outline: none; font: inherit; font-size: 0.95rem; color: #0f172a; background: transparent; }
    .alert-banner.error { display: flex; gap: 10px; align-items: center; padding: 12px 16px; border-radius: 12px; background: #fef2f2; color: #b91c1c; }
    .table-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 8px; overflow-x: auto; }
    .state { padding: 24px; text-align: center; color: #64748b; margin: 0; }
    .patients-table { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
    .patients-table th { text-align: left; padding: 12px; color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0; white-space: nowrap; }
    .patients-table td { padding: 12px; border-bottom: 1px solid #f1f5f9; color: #334155; }
    .file-number { font-family: monospace; color: #0369a1; white-space: nowrap; }
    .name { font-weight: 600; color: #0f172a; }
    .allergy-badge { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; background: #fef2f2; color: #b91c1c; font-weight: 600; }
    .allergy-badge .material-symbols-outlined { font-size: 16px; }
    .muted { color: #94a3b8; }
    .btn-open { padding: 6px 12px; border-radius: 8px; background: #e0f2fe; color: #0369a1; font-weight: 600; text-decoration: none; white-space: nowrap; }
    .pagination { display: flex; justify-content: space-between; align-items: center; padding: 12px; color: #64748b; font-size: 0.9rem; }
    .pagination button { padding: 8px 14px; border-radius: 8px; border: 1px solid #cbd5e1; background: #fff; cursor: pointer; }
    .pagination button:disabled { opacity: 0.5; cursor: default; }
  `]
})
export class AdminPatientsComponent implements OnInit, OnDestroy {
  patients: PatientSummary[] = [];
  search = '';
  page = 1;
  pages = 1;
  total = 0;
  isLoading = false;
  errorMessage = '';

  readonly search$ = new Subject<string>();
  private subscription?: Subscription;

  /** Seul le dentiste crée des dossiers ; l'assistant(e) consulte. */
  readonly canCreate: boolean;
  creating = false;

  constructor(private patientService: PatientService, auth: AuthService) {
    this.canCreate = auth.hasRole('dentiste');
  }

  ngOnInit(): void {
    this.subscription = this.search$
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe(() => this.load(1));
    this.load(1);
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  goTo(page: number): void {
    if (page >= 1 && page <= this.pages) this.load(page);
  }

  load(page: number): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.patientService.list(this.search, page).subscribe({
      next: (res) => {
        this.patients = res.patients;
        this.page = res.page;
        this.pages = res.pages;
        this.total = res.total;
        this.isLoading = false;
      },
      error: () => {
        this.patients = [];
        this.errorMessage = 'Impossible de charger les dossiers patients.';
        this.isLoading = false;
      }
    });
  }
}
