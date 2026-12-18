import { EntityId } from './common.model';
import { Author } from './patient.model';

/** Rubriques saisies par le dentiste après la consultation. */
export interface ConsultationFields {
  reason: string;
  examination: string;
  diagnosis: string;
  notes: string;
}

/** Compte-rendu d'une consultation, rattaché au rendez-vous et au dossier patient. */
export interface Consultation extends ConsultationFields {
  id: EntityId;
  appointment: EntityId;
  patient: EntityId;
  dentist: EntityId | Author | null;
  date: string;
  start: string;
  createdAt: string;
  updatedAt: string;
}

/** Rendez-vous vu depuis le formulaire de compte-rendu. */
export interface ConsultationAppointment {
  id: EntityId;
  date: string;
  start: string;
  end: string;
  status: 'confirme' | 'annule';
  reason?: string;
  patient: { firstName: string; lastName?: string } | null;
  /** Dossier patient rattaché au compte du patient (null s'il n'est pas rattaché). */
  patientRecord: EntityId | null;
}

export const CONSULTATION_LABELS: Record<keyof ConsultationFields, string> = {
  reason: 'Motif',
  examination: 'Examen clinique',
  diagnosis: 'Diagnostic',
  notes: 'Notes'
};

export const CONSULTATION_MAX_LENGTH: Record<keyof ConsultationFields, number> = {
  reason: 300,
  examination: 3000,
  diagnosis: 2000,
  notes: 3000
};
