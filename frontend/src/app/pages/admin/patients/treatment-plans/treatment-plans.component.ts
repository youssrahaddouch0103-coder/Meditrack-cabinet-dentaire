import { CommonModule } from '@angular/common';
import { Component, DestroyRef, Input, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule, NgForm } from '@angular/forms';
import { finalize } from 'rxjs';
import { EntityId } from '../../../../models/common.model';
import { PLAN_STATUS_LABELS, TreatmentItemInput, TreatmentPlan, TreatmentPlanStatus } from '../../../../models/treatment-plan.model';
import { TreatmentPlanService } from '../../../../services/treatment-plan.service';

interface DraftItem {
  tooth: number | null;
  procedure: string;
  sessions: number | null;
  rate: string;
}

const RATE_PATTERN = '[0-9]{1,6}([.,][0-9]{1,2})?';
const emptyItem = (): DraftItem => ({ tooth: null, procedure: '', sessions: 1, rate: '' });

function toCents(rate: string): number {
  const [whole, fractional = ''] = rate.trim().split(/[.,]/);
  return Number(whole) * 100 + Number(fractional.padEnd(2, '0'));
}

@Component({
  selector: 'app-treatment-plans',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './treatment-plans.component.html',
  styleUrl: './treatment-plans.component.scss'
})
export class TreatmentPlansComponent implements OnInit {
  @Input({ required: true }) patientId!: EntityId;
  @Input({ required: true }) toothNumbers!: number[];

  private readonly destroyRef = inject(DestroyRef);
  readonly labels = PLAN_STATUS_LABELS;
  readonly ratePattern = RATE_PATTERN;
  readonly maxItems = 40;
  plans: TreatmentPlan[] = [];
  draft: DraftItem[] = [];
  editing?: TreatmentPlan;
  status: TreatmentPlanStatus = 'propose';
  loading = false;
  saving = false;
  loadError = '';
  formError = '';
  savedMessage = '';

  constructor(private service: TreatmentPlanService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.loadError = '';
    this.service.list(this.patientId).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.loading = false)
    ).subscribe({
      next: (plans) => this.plans = plans,
      error: () => this.loadError = 'Impossible de charger les plans de traitement.'
    });
  }

  open(plan?: TreatmentPlan): void {
    this.editing = plan;
    this.status = plan?.status ?? 'propose';
    this.draft = plan ? plan.items.map((item) => ({
      tooth: item.tooth, procedure: item.procedure, sessions: item.sessions, rate: (item.rateCents / 100).toFixed(2)
    })) : [emptyItem()];
    this.formError = '';
    this.savedMessage = '';
  }

  close(): void {
    this.draft = [];
    this.editing = undefined;
    this.formError = '';
  }

  addItem(): void { this.draft.push(emptyItem()); }
  removeItem(index: number): void { this.draft.splice(index, 1); }

  get totalCents(): number {
    return this.draft.reduce((total, item) => {
      const cents = toCents(item.rate);
      return total + (Number.isFinite(cents) ? cents * (item.sessions ?? 0) : 0);
    }, 0);
  }

  save(form: NgForm): void {
    if (form.invalid || this.saving) return;
    const items: TreatmentItemInput[] = [];
    for (const { tooth, sessions, procedure, rate } of this.draft) {
      if (tooth === null || sessions === null || !Number.isInteger(sessions) || !procedure.trim()) {
        this.formError = 'Renseignez la dent, l’acte, le tarif et un nombre entier de séances pour chaque ligne.';
        return;
      }
      items.push({ tooth, sessions, procedure: procedure.trim(), rateCents: toCents(rate) });
    }

    this.saving = true;
    this.formError = '';
    const editing = this.editing;
    const request = editing
      ? this.service.update(this.patientId, editing.id, items, this.status, editing.version)
      : this.service.create(this.patientId, items);
    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving = false)).subscribe({
      next: (plan) => {
        this.plans = editing ? this.plans.map((existing) => existing.id === plan.id ? plan : existing) : [plan, ...this.plans];
        this.close();
        this.savedMessage = editing ? 'Devis mis à jour.' : 'Devis créé.';
      },
      error: (err) => {
        this.formError = err?.error?.details?.[0]?.message ?? err?.error?.message ?? 'Impossible d’enregistrer le devis.';
        if (err?.status === 409) this.load();
      }
    });
  }
}
