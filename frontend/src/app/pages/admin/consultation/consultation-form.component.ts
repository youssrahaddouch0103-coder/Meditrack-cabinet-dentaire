import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ConsultationService } from '../../../services/consultation.service';
import {
  CONSULTATION_LABELS, CONSULTATION_MAX_LENGTH, Consultation, ConsultationAppointment, ConsultationFields
} from '../../../models/consultation.model';

type FieldKey = keyof ConsultationFields;

/** Saisie du compte-rendu et du diagnostic d'une consultation, depuis un rendez-vous de l'agenda. */
@Component({
  selector: 'app-consultation-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="report-page">
      <a routerLink="/admin/agenda" class="back-link">
        <span class="material-symbols-outlined">arrow_back</span> Mon agenda
      </a>

      <p class="state" *ngIf="loading">Chargement du rendez-vous…</p>
      <div class="banner error" *ngIf="loadError">{{ loadError }}</div>

      <ng-container *ngIf="appointment as a">
        <div class="page-header">
          <div>
            <h1 class="page-title">Compte-rendu de consultation</h1>
            <p class="page-subtitle">{{ patientName(a) }} · {{ dateLabel(a.date) }} à {{ a.start }}</p>
          </div>
          <a *ngIf="a.patientRecord" class="btn-secondary" [routerLink]="['/admin/patients', a.patientRecord]">
            <span class="material-symbols-outlined">folder_shared</span> Dossier patient
          </a>
        </div>

        <div class="banner warning" *ngIf="!a.patientRecord && !consultation">
          Le compte de ce patient n'est rattaché à aucun dossier. Rattachez-le depuis « Dossiers patients »
          (onglet Identité et contact) avant de saisir le compte-rendu.
        </div>
        <div class="banner warning" *ngIf="a.status === 'annule'">Ce rendez-vous a été annulé.</div>
        <div class="banner warning" *ngIf="notStartedYet(a)">Le compte-rendu se saisit une fois le rendez-vous commencé.</div>

        <form class="card" (ngSubmit)="save(a)" *ngIf="canEdit(a)">
          <label *ngFor="let key of keys" [for]="'f-' + key">
            <span>{{ label(key) }} <em *ngIf="key === 'diagnosis'">(obligatoire)</em></span>
            <input *ngIf="key === 'reason'; else area" [id]="'f-' + key" [name]="key" type="text"
                   [(ngModel)]="draft[key]" [maxlength]="max(key)" />
            <ng-template #area>
              <textarea [id]="'f-' + key" [name]="key" [rows]="key === 'diagnosis' ? 3 : 5"
                        [(ngModel)]="draft[key]" [maxlength]="max(key)"></textarea>
            </ng-template>
          </label>

          <div class="banner error" *ngIf="formError">{{ formError }}</div>
          <div class="banner success" *ngIf="successMessage">{{ successMessage }}</div>

          <div class="actions">
            <span class="saved-at" *ngIf="consultation">Dernière modification : {{ consultation.updatedAt | date: 'dd/MM/yyyy HH:mm' }}</span>
            <button type="submit" class="btn-primary" [disabled]="saving">
              {{ saving ? 'Enregistrement…' : (consultation ? 'Enregistrer les modifications' : 'Enregistrer le compte-rendu') }}
            </button>
          </div>
        </form>
      </ng-container>
    </div>
  `,
  styles: [`
    .report-page { display: flex; flex-direction: column; gap: 16px; max-width: 860px; }
    .back-link { display: inline-flex; align-items: center; gap: 6px; color: #0369a1; text-decoration: none; font-weight: 600; width: fit-content; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
    .page-title { font-size: 1.8rem; font-weight: 800; color: #0f172a; margin: 0 0 6px; }
    .page-subtitle { font-size: 0.95rem; color: #64748b; margin: 0; }
    .state { color: #64748b; margin: 0; }
    .banner { padding: 12px 16px; border-radius: 12px; }
    .banner.error { background: #fef2f2; color: #b91c1c; }
    .banner.success { background: #ecfdf5; color: #047857; }
    .banner.warning { background: #fffbeb; color: #92400e; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 16px; }
    label { display: flex; flex-direction: column; gap: 6px; font-weight: 600; color: #334155; }
    label em { font-style: normal; font-weight: 400; color: #64748b; font-size: 0.85rem; }
    input, textarea { font: inherit; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 10px; color: #0f172a; background: #fff; resize: vertical; }
    input:focus, textarea:focus { outline: 2px solid #bae6fd; border-color: #0369a1; }
    .actions { display: flex; justify-content: flex-end; align-items: center; gap: 12px; flex-wrap: wrap; }
    .saved-at { color: #64748b; font-size: 0.85rem; margin-right: auto; }
    .btn-primary { padding: 10px 18px; border: none; border-radius: 10px; background: #0369a1; color: #fff; font-weight: 700; cursor: pointer; }
    .btn-primary:disabled { opacity: 0.6; cursor: default; }
    .btn-secondary { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 10px; background: #e0f2fe; color: #0369a1; font-weight: 600; text-decoration: none; }
  `]
})
export class ConsultationFormComponent implements OnInit {
  readonly keys: FieldKey[] = ['reason', 'examination', 'diagnosis', 'notes'];

  appointment?: ConsultationAppointment;
  consultation: Consultation | null = null;
  draft: ConsultationFields = { reason: '', examination: '', diagnosis: '', notes: '' };

  loading = true;
  loadError = '';
  saving = false;
  formError = '';
  successMessage = '';

  constructor(private route: ActivatedRoute, private consultations: ConsultationService) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.consultations.forAppointment(id).subscribe({
      next: ({ appointment, consultation }) => {
        this.appointment = appointment;
        this.setConsultation(consultation);
        if (!consultation) this.draft.reason = appointment.reason ?? '';
        this.loading = false;
      },
      error: (err) => {
        this.loadError = err?.status === 404 ? 'Ce rendez-vous est introuvable.' : 'Impossible de charger le rendez-vous.';
        this.loading = false;
      }
    });
  }

  private setConsultation(consultation: Consultation | null): void {
    this.consultation = consultation;
    if (consultation) {
      this.draft = {
        reason: consultation.reason, examination: consultation.examination,
        diagnosis: consultation.diagnosis, notes: consultation.notes
      };
    }
  }

  label(key: FieldKey): string {
    return CONSULTATION_LABELS[key];
  }

  max(key: FieldKey): number {
    return CONSULTATION_MAX_LENGTH[key];
  }

  patientName(a: ConsultationAppointment): string {
    return a.patient ? `${a.patient.firstName} ${a.patient.lastName || ''}`.trim() : 'Patient';
  }

  dateLabel(date: string): string {
    return new Date(`${date}T00:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  /** Comparaison avec la date et l'heure du cabinet (Africa/Casablanca). */
  notStartedYet(a: ConsultationAppointment, now = new Date()): boolean {
    const p = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(now).reduce<Record<string, string>>((acc, x) => ({ ...acc, [x.type]: x.value }), {});
    const today = `${p['year']}-${p['month']}-${p['day']}`;
    return a.date > today || (a.date === today && a.start > `${p['hour']}:${p['minute']}`);
  }

  canEdit(a: ConsultationAppointment): boolean {
    if (this.consultation) return true;
    return a.status === 'confirme' && !!a.patientRecord && !this.notStartedYet(a);
  }

  save(a: ConsultationAppointment): void {
    const fields = this.keys.reduce((acc, key) => ({ ...acc, [key]: this.draft[key].trim() }), {} as ConsultationFields);
    if (!fields.diagnosis) {
      this.formError = 'Le diagnostic est obligatoire.';
      return;
    }
    this.saving = true;
    this.formError = '';
    this.successMessage = '';
    const request$ = this.consultation
      ? this.consultations.update(this.consultation.id, fields)
      : this.consultations.create(a.id, fields);
    const created = !this.consultation;
    request$.subscribe({
      next: (consultation) => {
        this.setConsultation(consultation);
        this.saving = false;
        this.successMessage = created
          ? 'Compte-rendu enregistré dans le dossier du patient.'
          : 'Compte-rendu mis à jour.';
      },
      error: (err) => {
        this.saving = false;
        this.formError = err?.error?.message || "L'enregistrement a échoué. Réessayez.";
      }
    });
  }
}
