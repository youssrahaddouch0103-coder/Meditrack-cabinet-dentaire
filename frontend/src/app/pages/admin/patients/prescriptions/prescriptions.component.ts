import { CommonModule } from '@angular/common';
import { Component, DestroyRef, Input, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule, NgForm } from '@angular/forms';
import { finalize } from 'rxjs';
import { EntityId } from '../../../../models/common.model';
import { Author } from '../../../../models/patient.model';
import { Prescription, PrescriptionItem } from '../../../../models/prescription.model';
import { PrescriptionService } from '../../../../services/prescription.service';

const emptyItem = (): PrescriptionItem => ({ medication: '', dosage: '', duration: '' });

@Component({
  selector: 'app-prescriptions',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './prescriptions.component.html',
  styleUrl: './prescriptions.component.scss'
})
export class PrescriptionsComponent implements OnInit {
  @Input({ required: true }) patientId!: EntityId;
  @Input() readOnly = false;

  private readonly destroyRef = inject(DestroyRef);
  readonly maxItems = 20;
  prescriptions: Prescription[] = [];
  draft: PrescriptionItem[] = [];
  notes = '';
  loading = false;
  saving = false;
  downloadingId?: string;
  loadError = '';
  formError = '';
  pdfError = '';
  savedMessage = '';

  constructor(private service: PrescriptionService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.loadError = '';
    this.service.list(this.patientId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading = false)
    ).subscribe({
      next: (prescriptions) => this.prescriptions = prescriptions,
      error: () => this.loadError = 'Impossible de charger les ordonnances.'
    });
  }

  open(): void {
    if (this.readOnly) return;
    this.draft = [emptyItem()];
    this.notes = '';
    this.formError = '';
    this.savedMessage = '';
  }

  close(): void {
    this.draft = [];
    this.notes = '';
    this.formError = '';
  }

  addItem(): void {
    if (this.draft.length < this.maxItems) this.draft.push(emptyItem());
  }

  removeItem(index: number): void {
    if (this.draft.length > 1) this.draft.splice(index, 1);
  }

  save(form: NgForm): void {
    if (this.readOnly || form.invalid || this.saving) return;
    const items = this.draft.map((item) => ({
      medication: item.medication.trim(),
      dosage: item.dosage.trim(),
      duration: item.duration.trim()
    }));
    if (items.some((item) => !item.medication || !item.dosage || !item.duration)) {
      this.formError = 'Renseignez le médicament, la posologie et la durée pour chaque ligne.';
      return;
    }

    this.saving = true;
    this.formError = '';
    const trimmedNotes = this.notes.trim();
    const payload = trimmedNotes ? { items, notes: trimmedNotes } : { items };
    this.service.create(this.patientId, payload).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving = false)
    ).subscribe({
      next: (prescription) => {
        this.prescriptions = [prescription, ...this.prescriptions];
        this.close();
        this.savedMessage = `Ordonnance ${prescription.number} créée.`;
      },
      error: (err) => {
        this.formError = err?.error?.details?.[0]?.message ?? err?.error?.message ?? "Impossible d'enregistrer l'ordonnance.";
      }
    });
  }

  download(prescription: Prescription): void {
    this.downloadingId = prescription.id;
    this.pdfError = '';
    this.service.downloadPdf(this.patientId, prescription.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.downloadingId = undefined)
    ).subscribe({
      next: (blob) => this.savePdf(blob, `ordonnance-${prescription.number || prescription.id}.pdf`),
      error: () => this.pdfError = "Impossible de télécharger l'ordonnance en PDF."
    });
  }

  authorName(author?: Author | null): string {
    return author ? `${author.title || 'Dr'} ${author.firstName} ${author.lastName}`.trim() : 'Praticien';
  }

  private savePdf(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }
}
