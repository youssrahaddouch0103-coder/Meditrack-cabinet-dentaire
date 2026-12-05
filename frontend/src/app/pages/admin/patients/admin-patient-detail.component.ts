import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PatientService } from '../../../services/patient.service';
import { AuthService } from '../../../services/auth.service';
import { Patient, TOOTH_STATUS_LABELS, Tooth } from '../../../models/patient.model';

type Tab = 'identite' | 'medical' | 'dents';

@Component({
  selector: 'app-admin-patient-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="patient-page">
      <a routerLink="/admin/patients" class="back-link">
        <span class="material-symbols-outlined">arrow_back</span> Dossiers patients
      </a>

      <p class="state" *ngIf="isLoading">Chargement du dossier…</p>
      <div class="alert-banner error" *ngIf="errorMessage">
        <span class="material-symbols-outlined">error</span>
        <span>{{ errorMessage }}</span>
      </div>

      <ng-container *ngIf="patient as p">
        <div class="page-header">
          <div>
            <h1 class="page-title">{{ p.lastName | uppercase }} {{ p.firstName }}</h1>
            <p class="page-subtitle">
              Dossier {{ p.fileNumber || '—' }} · né(e) le {{ p.birthDate | date: 'dd/MM/yyyy' }} ({{ age(p.birthDate) }} ans)
            </p>
          </div>
          <span class="readonly-badge" *ngIf="readOnly">
            <span class="material-symbols-outlined">visibility</span> Lecture seule
          </span>
        </div>

        <div class="allergy-alert" *ngIf="p.allergies.length > 0">
          <span class="material-symbols-outlined">warning</span>
          <span>Allergies : {{ p.allergies.join(', ') }}</span>
        </div>

        <div class="tabs" role="tablist">
          <button type="button" role="tab" *ngFor="let t of tabs" [class.active]="tab === t.id"
                  [attr.aria-selected]="tab === t.id" (click)="tab = t.id">{{ t.label }}</button>
        </div>

        <section class="tab-panel" *ngIf="tab === 'identite'">
          <dl class="fields">
            <dt>Nom</dt><dd>{{ p.lastName }}</dd>
            <dt>Prénom</dt><dd>{{ p.firstName }}</dd>
            <dt>Date de naissance</dt><dd>{{ p.birthDate | date: 'dd/MM/yyyy' }}</dd>
            <dt>Téléphone</dt><dd>{{ p.phone || '—' }}</dd>
            <dt>E-mail</dt><dd>{{ p.email || '—' }}</dd>
            <dt>Adresse</dt><dd>{{ p.address || '—' }}</dd>
            <dt>Dossier créé</dt>
            <dd>le {{ p.createdAt | date: 'dd/MM/yyyy' }}<span *ngIf="p.createdBy"> par {{ p.createdBy.title || 'Dr' }} {{ p.createdBy.firstName }} {{ p.createdBy.lastName }}</span></dd>
          </dl>
        </section>

        <section class="tab-panel medical" *ngIf="tab === 'medical'">
          <div *ngFor="let block of medicalBlocks(p)" class="medical-block" [class.danger]="block.danger">
            <h3>{{ block.title }}</h3>
            <ul *ngIf="block.items.length > 0"><li *ngFor="let item of block.items">{{ item }}</li></ul>
            <p class="muted" *ngIf="block.items.length === 0">Rien de signalé</p>
          </div>
        </section>

        <section class="tab-panel" *ngIf="tab === 'dents'">
          <p class="hint">Numérotation FDI, vue du praticien : maxillaire en haut, mandibule en bas.</p>
          <div class="odontogram">
            <div class="arch" *ngFor="let row of teethRows(p.odontogram)">
              <div class="tooth" *ngFor="let tooth of row" [class.unknown]="tooth.status === 'non-renseigne'"
                   [title]="tooth.number + ' : ' + statusLabel(tooth.status)">
                <span class="tooth-number">{{ tooth.number }}</span>
                <span class="tooth-status">{{ statusLabel(tooth.status) }}</span>
              </div>
            </div>
          </div>
        </section>
      </ng-container>
    </div>
  `,
  styles: [`
    .patient-page { display: flex; flex-direction: column; gap: 18px; }
    .back-link { display: inline-flex; align-items: center; gap: 6px; color: #0369a1; text-decoration: none; font-weight: 600; width: fit-content; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
    .page-title { font-size: 1.7rem; font-weight: 800; color: #0f172a; margin: 0 0 6px; }
    .page-subtitle { color: #64748b; margin: 0; }
    .readonly-badge { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: #f1f5f9; color: #475569; font-weight: 600; font-size: 0.85rem; }
    .allergy-alert { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-radius: 12px; background: #fef2f2; color: #b91c1c; font-weight: 700; border: 1px solid #fecaca; }
    .alert-banner.error { display: flex; gap: 10px; align-items: center; padding: 12px 16px; border-radius: 12px; background: #fef2f2; color: #b91c1c; }
    .state { color: #64748b; }
    .tabs { display: flex; gap: 4px; border-bottom: 1px solid #e2e8f0; overflow-x: auto; }
    .tabs button { padding: 10px 16px; border: none; background: none; font: inherit; font-weight: 600; color: #64748b; cursor: pointer; border-bottom: 2px solid transparent; white-space: nowrap; }
    .tabs button.active { color: #0369a1; border-bottom-color: #0369a1; }
    .tab-panel { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 20px; }
    .fields { display: grid; grid-template-columns: 180px 1fr; gap: 10px 16px; margin: 0; }
    .fields dt { color: #64748b; }
    .fields dd { margin: 0; color: #0f172a; font-weight: 500; }
    .medical { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
    .medical-block { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; }
    .medical-block.danger { border-color: #fecaca; background: #fef2f2; }
    .medical-block.danger h3 { color: #b91c1c; }
    .medical-block h3 { margin: 0 0 8px; font-size: 1rem; color: #0f172a; }
    .medical-block ul { margin: 0; padding-left: 18px; color: #334155; }
    .muted, .hint { color: #94a3b8; margin: 0; }
    .hint { margin-bottom: 12px; font-size: 0.85rem; }
    .odontogram { display: flex; flex-direction: column; gap: 14px; overflow-x: auto; }
    .arch { display: grid; grid-template-columns: repeat(16, minmax(46px, 1fr)); gap: 6px; }
    .tooth { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 2px; border-radius: 10px; border: 1px solid #bae6fd; background: #f0f9ff; }
    .tooth.unknown { border-color: #e2e8f0; background: #f8fafc; }
    .tooth-number { font-weight: 700; color: #0f172a; }
    .tooth-status { font-size: 0.65rem; color: #64748b; text-align: center; line-height: 1.1; }
    @media (max-width: 600px) { .fields { grid-template-columns: 1fr; } .fields dd { margin-bottom: 8px; } }
  `]
})
export class AdminPatientDetailComponent implements OnInit {
  patient?: Patient;
  isLoading = true;
  errorMessage = '';
  tab: Tab = 'identite';
  readonly tabs: { id: Tab; label: string }[] = [
    { id: 'identite', label: 'Identité et contact' },
    { id: 'medical', label: 'Médical' },
    { id: 'dents', label: 'Schéma dentaire' }
  ];
  /** L'assistant(e) consulte sans pouvoir modifier. */
  readonly readOnly: boolean;

  constructor(private route: ActivatedRoute, private patientService: PatientService, auth: AuthService) {
    this.readOnly = !auth.hasRole('dentiste');
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.patientService.get(id).subscribe({
      next: (patient) => {
        this.patient = patient;
        this.isLoading = false;
      },
      error: (err) => {
        this.errorMessage = err?.status === 404 ? 'Ce dossier patient est introuvable.' : 'Impossible de charger le dossier.';
        this.isLoading = false;
      }
    });
  }

  age(birthDate: string): number {
    const birth = new Date(birthDate);
    const now = new Date();
    let age = now.getFullYear() - birth.getFullYear();
    const m = now.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age -= 1;
    return age;
  }

  medicalBlocks(p: Patient) {
    return [
      { title: 'Allergies', items: p.allergies, danger: p.allergies.length > 0 },
      { title: 'Antécédents médicaux', items: p.medicalHistory, danger: false },
      { title: 'Traitements en cours', items: p.ongoingTreatments, danger: false }
    ];
  }

  /** Deux arcades vues par le praticien : 18→11 | 21→28 en haut, 48→41 | 31→38 en bas. */
  teethRows(teeth: Tooth[]): Tooth[][] {
    const byNumber = new Map(teeth.map((t) => [t.number, t]));
    const pick = (numbers: number[]) => numbers.map((n) => byNumber.get(n) ?? { number: n, status: 'non-renseigne' });
    const range = (q: number, reverse: boolean) => {
      const list = Array.from({ length: 8 }, (_, i) => q * 10 + i + 1);
      return reverse ? list.reverse() : list;
    };
    return [pick([...range(1, true), ...range(2, false)]), pick([...range(4, true), ...range(3, false)])];
  }

  statusLabel(status: string): string {
    return TOOTH_STATUS_LABELS[status] ?? status;
  }
}
