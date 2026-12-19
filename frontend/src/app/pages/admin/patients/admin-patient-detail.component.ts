import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PatientAccountLinkComponent } from './account-link/patient-account-link.component';
import { PatientService } from '../../../services/patient.service';
import { AuthService } from '../../../services/auth.service';
import { ConsultationService } from '../../../services/consultation.service';
import { CONSULTATION_LABELS, Consultation, ConsultationFields } from '../../../models/consultation.model';
import { TreatmentPlansComponent } from './treatment-plans/treatment-plans.component';
import { PrescriptionsComponent } from './prescriptions/prescriptions.component';
import {
  Author, HistoryEntry, Patient, PatientUpdate, TOOTH_NUMBERS, TOOTH_STATUSES, TOOTH_STATUS_LABELS, Tooth
} from '../../../models/patient.model';

type Tab = 'identite' | 'medical' | 'dents' | 'consultations' | 'ordonnances' | 'historique' | 'traitements';
type MedicalKey = 'medicalHistory' | 'allergies' | 'ongoingTreatments';

const MEDICAL_LABELS: Record<MedicalKey, string> = {
  medicalHistory: 'Antécédents médicaux',
  allergies: 'Allergies',
  ongoingTreatments: 'Traitements en cours'
};

@Component({
  selector: 'app-admin-patient-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PatientAccountLinkComponent, TreatmentPlansComponent, PrescriptionsComponent],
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

      <div class="alert-banner success" *ngIf="successMessage">
        <span class="material-symbols-outlined">check_circle</span>
        <span>{{ successMessage }}</span>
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
                  [attr.aria-selected]="tab === t.id" (click)="selectTab(t.id)">{{ t.label }}</button>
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
          <app-patient-account-link *ngIf="!readOnly" [patientId]="p.id"></app-patient-account-link>
        </section>

        <section class="tab-panel" *ngIf="tab === 'medical'">
          <div class="medical" *ngIf="!editing">
            <div *ngFor="let block of medicalBlocks(p)" class="medical-block" [class.danger]="block.danger">
              <h3>{{ block.title }}</h3>
              <ul *ngIf="block.items.length > 0"><li *ngFor="let item of block.items">{{ item }}</li></ul>
              <p class="muted" *ngIf="block.items.length === 0">Rien de signalé</p>
            </div>
          </div>
          <button type="button" class="btn primary edit-btn" *ngIf="!readOnly && !editing" (click)="startEdit(p)">
            <span class="material-symbols-outlined">edit</span> Modifier
          </button>

          <div class="edit-form" *ngIf="editing">
            <p class="hint">Une entrée par ligne (300 caractères maximum chacune).</p>
            <label *ngFor="let key of medicalKeys" [class.danger]="key === 'allergies'">
              <span>{{ medicalLabel(key) }}</span>
              <textarea rows="4" [(ngModel)]="draft[key]" [ngModelOptions]="{ standalone: true }"></textarea>
            </label>
            <div class="alert-banner error" *ngIf="formError">
              <span class="material-symbols-outlined">error</span>
              <span>{{ formError }}</span>
            </div>
            <div class="actions">
              <button type="button" class="btn primary" [disabled]="saving" (click)="saveMedical(p)">Enregistrer</button>
              <button type="button" class="btn" [disabled]="saving" (click)="cancelEdit()">Annuler</button>
            </div>
          </div>
        </section>

        <section class="tab-panel" *ngIf="tab === 'dents'">
          <p class="hint">
            Numérotation FDI, vue du praticien : maxillaire en haut, mandibule en bas.
            <span *ngIf="!readOnly">Cliquez sur une dent pour modifier son état.</span>
          </p>
          <div class="odontogram">
            <div class="arch" *ngFor="let row of teethRows(p.odontogram)">
              <button type="button" class="tooth" *ngFor="let tooth of row"
                      [class.unknown]="tooth.status === 'non-renseigne'"
                      [class.selectable]="!readOnly"
                      [class.selected]="selectedTooth?.number === tooth.number"
                      [ngClass]="'status-' + tooth.status"
                      [title]="tooth.number + ' : ' + statusLabel(tooth.status)"
                      (click)="selectTooth(tooth)">
                <span class="tooth-number">{{ tooth.number }}</span>
                <span class="tooth-status">{{ statusLabel(tooth.status) }}</span>
              </button>
            </div>
          </div>

          <div class="tooth-editor" *ngIf="selectedTooth && !readOnly">
            <strong>Dent {{ selectedTooth.number }}</strong>
            <select [(ngModel)]="selectedStatus" [ngModelOptions]="{ standalone: true }" aria-label="État de la dent">
              <option *ngFor="let status of toothStatuses" [value]="status">{{ statusLabel(status) }}</option>
            </select>
            <button type="button" class="btn primary" [disabled]="saving || selectedStatus === selectedTooth.status"
                    (click)="saveTooth(p)">Enregistrer</button>
            <button type="button" class="btn" [disabled]="saving" (click)="selectedTooth = undefined">Annuler</button>
          </div>
          <div class="alert-banner error" *ngIf="formError && tab === 'dents'">
            <span class="material-symbols-outlined">error</span>
            <span>{{ formError }}</span>
          </div>
        </section>

        <section class="tab-panel" *ngIf="tab === 'ordonnances'">
          <app-prescriptions [patientId]="p.id" [readOnly]="readOnly" />
        </section>

        <section class="tab-panel" *ngIf="tab === 'traitements' && !readOnly">
          <app-treatment-plans [patientId]="p.id" [toothNumbers]="toothNumbers" />
        </section>

        <section class="tab-panel" *ngIf="tab === 'consultations'">
          <p class="state" *ngIf="consultationsLoading">Chargement des comptes-rendus…</p>
          <p class="state" *ngIf="consultationsError">{{ consultationsError }}</p>
          <p class="state" *ngIf="consultations && consultations.length === 0">
            Aucun compte-rendu pour l'instant. Le dentiste le saisit depuis son agenda, après la consultation.
          </p>
          <article class="consultation" *ngFor="let c of consultations">
            <header>
              <strong>{{ consultationDate(c) }} à {{ c.start }}</strong>
              <span>{{ consultationAuthor(c) }}</span>
            </header>
            <dl>
              <ng-container *ngFor="let key of consultationKeys">
                <ng-container *ngIf="c[key]">
                  <dt>{{ consultationLabel(key) }}</dt>
                  <dd [class.diagnosis]="key === 'diagnosis'">{{ c[key] }}</dd>
                </ng-container>
              </ng-container>
            </dl>
          </article>
        </section>

        <section class="tab-panel" *ngIf="tab === 'historique'">
          <ul class="history">
            <li *ngFor="let entry of historyEntries(p)">
              <strong>{{ entry.at | date: 'dd/MM/yyyy HH:mm' }}</strong> · {{ authorName(entry.by) }}
              <div class="history-fields">{{ fieldsLabel(entry.fields) }}</div>
            </li>
            <li>
              <strong>{{ p.createdAt | date: 'dd/MM/yyyy HH:mm' }}</strong> · {{ authorName(p.createdBy) }}
              <div class="history-fields">Création du dossier</div>
            </li>
          </ul>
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
    .alert-banner.success { display: flex; gap: 10px; align-items: center; padding: 12px 16px; border-radius: 12px; background: #f0fdf4; color: #166534; }
    .btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 16px; border-radius: 10px; border: 1px solid #cbd5e1; background: #fff; font: inherit; font-weight: 600; color: #334155; cursor: pointer; }
    .btn.primary { background: #0369a1; border-color: #0369a1; color: #fff; }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .edit-btn { margin-top: 16px; }
    .edit-form { display: flex; flex-direction: column; gap: 14px; }
    .edit-form label { display: flex; flex-direction: column; gap: 6px; font-weight: 600; color: #0f172a; }
    .edit-form label.danger { color: #b91c1c; }
    .edit-form label.danger textarea { border-color: #fecaca; background: #fef2f2; }
    .edit-form textarea { padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 10px; font: inherit; font-weight: 400; resize: vertical; }
    .actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .tooth-editor { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 16px; padding: 12px 16px; border: 1px solid #bae6fd; border-radius: 12px; background: #f0f9ff; }
    .tooth-editor select { padding: 8px 10px; border-radius: 10px; border: 1px solid #cbd5e1; font: inherit; }
    .history { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
    .history li { padding-left: 14px; border-left: 3px solid #bae6fd; color: #334155; }
    .history-fields { color: #64748b; margin-top: 2px; }
    .state { color: #64748b; }
    .consultation { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; margin-bottom: 12px; }
    .consultation:last-child { margin-bottom: 0; }
    .consultation header { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; color: #0f172a; margin-bottom: 8px; }
    .consultation header span { color: #64748b; }
    .consultation dl { margin: 0; display: grid; grid-template-columns: 160px 1fr; gap: 6px 12px; }
    .consultation dt { color: #64748b; font-weight: 600; }
    .consultation dd { margin: 0; color: #334155; white-space: pre-line; }
    .consultation dd.diagnosis { color: #0f172a; font-weight: 700; }
    @media (max-width: 600px) { .consultation dl { grid-template-columns: 1fr; } }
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
    .tooth { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 2px; border-radius: 10px; border: 1px solid #bae6fd; background: #f0f9ff; font: inherit; cursor: default; }
    .tooth.selectable { cursor: pointer; }
    .tooth.selectable:hover { border-color: #0369a1; }
    .tooth.selected { outline: 2px solid #0369a1; }
    .tooth.status-carie, .tooth.status-a-surveiller { border-color: #fecaca; background: #fef2f2; }
    .tooth.status-absente { border-style: dashed; background: #f8fafc; }
    .tooth.status-saine { border-color: #bbf7d0; background: #f0fdf4; }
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
    { id: 'dents', label: 'Schéma dentaire' },
    { id: 'consultations', label: 'Consultations' },
    { id: 'ordonnances', label: 'Ordonnances' },
    { id: 'historique', label: 'Historique' }
  ];
  /** L'assistant(e) consulte sans pouvoir modifier. */
  readonly readOnly: boolean;

  readonly medicalKeys: MedicalKey[] = ['allergies', 'medicalHistory', 'ongoingTreatments'];
  readonly toothStatuses = TOOTH_STATUSES;
  readonly toothNumbers = TOOTH_NUMBERS;

  // Modification des rubriques médicales
  editing = false;
  draft: Record<MedicalKey, string> = { medicalHistory: '', allergies: '', ongoingTreatments: '' };
  // Modification d'une dent
  selectedTooth?: Tooth;
  selectedStatus = 'non-renseigne';

  saving = false;
  formError = '';
  successMessage = '';

  // Comptes-rendus de consultation (MTD-25), chargés à l'ouverture de l'onglet
  consultations?: Consultation[];
  consultationsLoading = false;
  consultationsError = '';
  readonly consultationKeys: (keyof ConsultationFields)[] = ['reason', 'examination', 'diagnosis', 'notes'];

  constructor(
    private route: ActivatedRoute,
    private patientService: PatientService,
    private consultationService: ConsultationService,
    auth: AuthService
  ) {
    this.readOnly = !auth.hasRole('dentiste');
    if (!this.readOnly) this.tabs.push({ id: 'traitements', label: 'Plans et devis' });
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

  selectTab(tab: Tab): void {
    this.tab = tab;
    if (tab === 'consultations' && this.patient && !this.consultations && !this.consultationsLoading) {
      this.loadConsultations(this.patient.id);
    }
  }

  private loadConsultations(patientId: string): void {
    this.consultationsLoading = true;
    this.consultationsError = '';
    this.consultationService.listForPatient(patientId).subscribe({
      next: (list) => {
        this.consultations = list;
        this.consultationsLoading = false;
      },
      error: () => {
        this.consultationsError = 'Impossible de charger les comptes-rendus.';
        this.consultationsLoading = false;
      }
    });
  }

  consultationLabel(key: keyof ConsultationFields): string {
    return CONSULTATION_LABELS[key];
  }

  consultationDate(c: Consultation): string {
    return new Date(`${c.date}T00:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  consultationAuthor(c: Consultation): string {
    return c.dentist && typeof c.dentist === 'object' ? this.authorName(c.dentist) : '';
  }

  medicalLabel(key: MedicalKey): string {
    return MEDICAL_LABELS[key];
  }

  startEdit(p: Patient): void {
    this.draft = {
      medicalHistory: p.medicalHistory.join('\n'),
      allergies: p.allergies.join('\n'),
      ongoingTreatments: p.ongoingTreatments.join('\n')
    };
    this.formError = '';
    this.successMessage = '';
    this.editing = true;
  }

  cancelEdit(): void {
    this.editing = false;
    this.formError = '';
  }

  /** Une entrée par ligne ; les lignes vides sont ignorées. */
  private parseLines(text: string): string[] {
    return text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0);
  }

  saveMedical(p: Patient): void {
    const changes: PatientUpdate = {};
    for (const key of this.medicalKeys) {
      const list = this.parseLines(this.draft[key]);
      if (list.length > 50) {
        this.formError = `${MEDICAL_LABELS[key]} : 50 entrées maximum.`;
        return;
      }
      if (list.some((item) => item.length > 300)) {
        this.formError = `${MEDICAL_LABELS[key]} : 300 caractères maximum par entrée.`;
        return;
      }
      changes[key] = list;
    }
    this.save(p, changes, () => (this.editing = false));
  }

  selectTooth(tooth: Tooth): void {
    if (this.readOnly) return;
    this.selectedTooth = tooth;
    this.selectedStatus = tooth.status;
    this.formError = '';
    this.successMessage = '';
  }

  saveTooth(p: Patient): void {
    if (!this.selectedTooth) return;
    const changes: PatientUpdate = { odontogram: [{ number: this.selectedTooth.number, status: this.selectedStatus }] };
    this.save(p, changes, () => (this.selectedTooth = undefined));
  }

  private save(p: Patient, changes: PatientUpdate, done: () => void): void {
    this.saving = true;
    this.formError = '';
    this.successMessage = '';
    this.patientService.update(p.id, changes).subscribe({
      next: (updated) => {
        this.patient = updated;
        this.saving = false;
        this.successMessage = 'Dossier mis à jour.';
        done();
      },
      error: (err) => {
        this.saving = false;
        this.formError = err?.status === 403
          ? 'Seul un dentiste peut modifier le dossier.'
          : err?.error?.message || 'La modification a échoué. Réessayez.';
      }
    });
  }

  /** Modifications les plus récentes en premier. */
  historyEntries(p: Patient): HistoryEntry[] {
    return [...(p.history ?? [])].reverse();
  }

  authorName(author?: Author | null): string {
    return author ? `${author.title || 'Dr'} ${author.firstName} ${author.lastName}` : 'Utilisateur inconnu';
  }

  /** « allergies », « dent 16 » → « Allergies, Dent 16 ». */
  fieldsLabel(fields: string[]): string {
    return fields
      .map((f) => MEDICAL_LABELS[f as MedicalKey] ?? f.charAt(0).toUpperCase() + f.slice(1))
      .join(', ');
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
