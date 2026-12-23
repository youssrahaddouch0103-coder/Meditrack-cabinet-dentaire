import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PatientService } from '../../services/patient.service';
import { AuthService } from '../../services/auth.service';
import { TreatmentPlanService } from '../../services/treatment-plan.service';
import { PrescriptionService } from '../../services/prescription.service';
import { Patient, TOOTH_STATUS_LABELS } from '../../models/patient.model';
import { PLAN_STATUS_LABELS, TreatmentPlan } from '../../models/treatment-plan.model';
import { Prescription } from '../../models/prescription.model';
import { PatientAppointmentsComponent } from './booking/patient-appointments.component';

/** Espace patient : le patient consulte son propre dossier, sans pouvoir le modifier, et l'exporte en PDF. */
@Component({
  selector: 'app-my-record',
  standalone: true,
  imports: [CommonModule, RouterLink, PatientAppointmentsComponent],
  template: `
    <main class="my-record">
      <header class="top">
        <a routerLink="/" class="back"><span class="material-symbols-outlined">arrow_back</span> Retour au site</a>
        <button type="button" class="btn ghost" (click)="logout()">
          <span class="material-symbols-outlined">logout</span> Déconnexion
        </button>
      </header>

      <!-- Rendez-vous : disponibles même avant le rattachement du dossier (nouveau patient) -->
      <app-patient-appointments></app-patient-appointments>

      <p class="state" *ngIf="loading">Chargement de votre dossier…</p>
      <div class="notice" *ngIf="!loading && errorMessage" role="alert">
        <span class="material-symbols-outlined">info</span>
        <span>{{ errorMessage }}</span>
      </div>

      <ng-container *ngIf="patient as p">
        <div class="title-row">
          <div>
            <h1>Mon dossier</h1>
            <p class="subtitle">{{ p.firstName }} {{ p.lastName | uppercase }} · dossier {{ p.fileNumber || '—' }}</p>
          </div>
          <button type="button" class="btn primary" (click)="downloadPdf()" [disabled]="downloading">
            <span class="material-symbols-outlined">picture_as_pdf</span>
            {{ downloading ? 'Préparation…' : 'Télécharger en PDF' }}
          </button>
        </div>
        <p class="readonly"><span class="material-symbols-outlined">lock</span> Consultation seule : pour toute correction, contactez le cabinet.</p>
        <p class="error" *ngIf="pdfError" role="alert">{{ pdfError }}</p>

        <div class="allergy-alert" *ngIf="p.allergies.length > 0">
          <span class="material-symbols-outlined">warning</span>
          <span>Allergies : {{ p.allergies.join(', ') }}</span>
        </div>

        <section class="card">
          <h2>Identité et contact</h2>
          <dl class="fields">
            <dt>Date de naissance</dt><dd>{{ p.birthDate | date: 'dd/MM/yyyy' }}</dd>
            <dt>Téléphone</dt><dd>{{ p.phone || '—' }}</dd>
            <dt>E-mail</dt><dd>{{ p.email || '—' }}</dd>
            <dt>Adresse</dt><dd>{{ p.address || '—' }}</dd>
          </dl>
        </section>

        <section class="card grid">
          <div *ngFor="let block of medicalBlocks(p)">
            <h2>{{ block.title }}</h2>
            <ul *ngIf="block.items.length > 0"><li *ngFor="let item of block.items">{{ item }}</li></ul>
            <p class="muted" *ngIf="block.items.length === 0">Rien de signalé</p>
          </div>
        </section>

        <section class="card">
          <h2>Mes dents</h2>
          <ul class="teeth" *ngIf="examinedTeeth(p).length > 0">
            <li *ngFor="let t of examinedTeeth(p)"><strong>{{ t.number }}</strong> {{ statusLabel(t.status) }}</li>
          </ul>
          <p class="muted" *ngIf="examinedTeeth(p).length === 0">Aucune dent renseignée pour le moment.</p>
        </section>

        <section class="card">
          <h2>Mes plans de traitement et devis</h2>
          <p class="state" *ngIf="plansLoading" role="status">Chargement des devis…</p>
          <p class="error" *ngIf="plansError" role="alert">{{ plansError }} <button type="button" class="btn ghost" (click)="loadPlans()">Réessayer</button></p>
          <p class="muted" *ngIf="!plansLoading && !plansError && !plans.length">Aucun devis pour le moment.</p>
          <p class="error" *ngIf="quoteError" role="alert">{{ quoteError }}</p>
          <details class="quote" *ngFor="let plan of plans">
            <summary>Devis du {{ plan.createdAt | date:'dd/MM/yyyy' }} · {{ planStatuses[plan.status] }} · {{ plan.totalCents / 100 | number:'1.2-2' }} MAD</summary>
            <ul>
              <li *ngFor="let item of plan.items">Dent {{ item.tooth }} · {{ item.procedure }} · {{ item.sessions }} séance(s) à {{ item.rateCents / 100 | number:'1.2-2' }} MAD</li>
            </ul>
            <button type="button" class="btn ghost" (click)="downloadQuote(plan)" [disabled]="!!downloadingQuote">
              {{ downloadingQuote === plan.id ? 'Préparation…' : 'Télécharger le devis (PDF)' }}
            </button>
          </details>
        </section>

        <section class="card">
          <h2>Mes ordonnances</h2>
          <p class="state" *ngIf="prescriptionsLoading" role="status">Chargement des ordonnances…</p>
          <p class="error" *ngIf="prescriptionsError" role="alert">{{ prescriptionsError }} <button type="button" class="btn ghost" (click)="loadPrescriptions()">Réessayer</button></p>
          <p class="muted" *ngIf="!prescriptionsLoading && !prescriptionsError && !prescriptions.length">Aucune ordonnance pour le moment.</p>
          <p class="error" *ngIf="prescriptionPdfError" role="alert">{{ prescriptionPdfError }}</p>
          <details class="quote prescription" *ngFor="let ord of prescriptions">
            <summary>Ordonnance {{ ord.number }} du {{ ord.issuedAt | date:'dd/MM/yyyy' }} ({{ ord.items.length }} ligne(s))</summary>
            <ul>
              <li *ngFor="let item of ord.items"><strong>{{ item.medication }}</strong> — {{ item.dosage }} · <em>{{ item.duration }}</em></li>
            </ul>
            <p class="muted" *ngIf="ord.notes">{{ ord.notes }}</p>
            <button type="button" class="btn ghost" (click)="downloadPrescription(ord)" [disabled]="!!downloadingPrescription">
              {{ downloadingPrescription === ord.id ? 'Préparation…' : "Télécharger l'ordonnance (PDF)" }}
            </button>
          </details>
        </section>
      </ng-container>
    </main>
  `,
  styles: [`
    .my-record { max-width: 900px; margin: 0 auto; padding: 24px 16px 48px; display: flex; flex-direction: column; gap: 16px; color: var(--text-primary, #0f172a); }
    .top { display: flex; justify-content: space-between; align-items: center; }
    .back { display: inline-flex; align-items: center; gap: 6px; color: #0ea5e9; text-decoration: none; font-weight: 600; }
    .title-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
    h1 { margin: 0 0 4px; font-size: 1.9rem; }
    h2 { margin: 0 0 10px; font-size: 1.05rem; }
    .subtitle, .muted, .state { color: var(--text-secondary, #64748b); margin: 0; }
    .readonly { display: flex; align-items: center; gap: 6px; color: var(--text-secondary, #64748b); margin: 0; font-size: 0.9rem; }
    .readonly .material-symbols-outlined { font-size: 18px; }
    .btn { display: inline-flex; align-items: center; gap: 6px; padding: 10px 16px; border-radius: 10px; font: inherit; font-weight: 600; cursor: pointer; border: 1px solid transparent; }
    .btn.primary { background: linear-gradient(135deg, #38bdf8, #0284c7); color: #fff; }
    .btn.ghost { background: transparent; border-color: var(--border-color, #cbd5e1); color: inherit; }
    .btn:disabled { opacity: 0.6; cursor: default; }
    .notice { display: flex; gap: 10px; padding: 14px 16px; border-radius: 12px; background: #e0f2fe; color: #075985; }
    .error { color: #dc2626; margin: 0; font-weight: 600; }
    .allergy-alert { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-radius: 12px; background: #fef2f2; color: #b91c1c; font-weight: 700; border: 1px solid #fecaca; }
    .card { background: var(--bg-surface, #fff); border: 1px solid var(--border-color, #e2e8f0); border-radius: 16px; padding: 18px 20px; }
    .card.grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
    .card ul { margin: 0; padding-left: 18px; }
    .fields { display: grid; grid-template-columns: 160px 1fr; gap: 8px 16px; margin: 0; }
    .fields dt { color: var(--text-secondary, #64748b); }
    .fields dd { margin: 0; }
    .teeth { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
    .teeth li { padding: 6px 10px; border-radius: 8px; border: 1px solid var(--border-color, #e2e8f0); }
    .quote { padding: 10px 0; border-top: 1px solid var(--border-color, #e2e8f0); }
    .quote summary { cursor: pointer; font-weight: 600; }
    .quote ul { margin: 8px 0 12px; }
    @media (max-width: 600px) { .fields { grid-template-columns: 1fr; } }
  `]
})
export class MyRecordComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  patient?: Patient;
  loading = true;
  errorMessage = '';
  downloading = false;
  pdfError = '';
  readonly planStatuses = PLAN_STATUS_LABELS;
  plans: TreatmentPlan[] = [];
  plansLoading = false;
  plansError = '';
  quoteError = '';
  downloadingQuote?: string;
  prescriptions: Prescription[] = [];
  prescriptionsLoading = false;
  prescriptionsError = '';
  prescriptionPdfError = '';
  downloadingPrescription?: string;

  constructor(
    private patientService: PatientService,
    private auth: AuthService,
    private router: Router,
    private planService: TreatmentPlanService,
    private prescriptionService: PrescriptionService
  ) {}

  ngOnInit(): void {
    this.patientService.getMine().subscribe({
      next: (patient) => { this.patient = patient; this.loading = false; this.loadPlans(); this.loadPrescriptions(); },
      error: (err) => {
        this.errorMessage = err?.status === 404
          ? "Votre dossier n'est pas encore disponible en ligne. Demandez au cabinet de le rattacher à votre compte."
          : 'Impossible de charger votre dossier pour le moment.';
        this.loading = false;
      }
    });
  }

  loadPlans(): void {
    this.plansLoading = true;
    this.plansError = '';
    this.planService.listMine().pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.plansLoading = false)
    ).subscribe({
      next: (plans) => this.plans = plans,
      error: () => this.plansError = 'Impossible de charger vos devis.'
    });
  }

  downloadQuote(plan: TreatmentPlan): void {
    this.downloadingQuote = plan.id;
    this.quoteError = '';
    this.planService.downloadMine(plan.id).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.downloadingQuote = undefined)
    ).subscribe({
      next: (blob) => this.savePdf(blob, `devis-${plan.id}.pdf`),
      error: () => this.quoteError = 'Impossible de télécharger le devis pour le moment.'
    });
  }

  loadPrescriptions(): void {
    this.prescriptionsLoading = true;
    this.prescriptionsError = '';
    this.prescriptionService.listMine().pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.prescriptionsLoading = false)
    ).subscribe({
      next: (list) => this.prescriptions = list,
      error: () => this.prescriptionsError = 'Impossible de charger vos ordonnances.'
    });
  }

  downloadPrescription(prescription: Prescription): void {
    this.downloadingPrescription = prescription.id;
    this.prescriptionPdfError = '';
    this.prescriptionService.downloadMine(prescription.id).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.downloadingPrescription = undefined)
    ).subscribe({
      next: (blob) => this.savePdf(blob, `ordonnance-${prescription.number || prescription.id}.pdf`),
      error: () => this.prescriptionPdfError = "Impossible de télécharger l'ordonnance pour le moment."
    });
  }

  medicalBlocks(p: Patient) {
    return [
      { title: 'Allergies', items: p.allergies },
      { title: 'Antécédents médicaux', items: p.medicalHistory },
      { title: 'Traitements en cours', items: p.ongoingTreatments }
    ];
  }

  examinedTeeth(p: Patient) {
    return (p.odontogram || []).filter((t) => t.status !== 'non-renseigne');
  }

  statusLabel(status: string): string {
    return TOOTH_STATUS_LABELS[status] ?? status;
  }

  downloadPdf(): void {
    this.downloading = true;
    this.pdfError = '';
    this.patientService.downloadMinePdf().subscribe({
      next: (blob) => {
        this.savePdf(blob, `dossier-${this.patient?.fileNumber || 'patient'}.pdf`);
        this.downloading = false;
      },
      error: () => { this.pdfError = "Le PDF n'a pas pu être généré. Réessayez plus tard."; this.downloading = false; }
    });
  }

  private savePdf(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }
}
