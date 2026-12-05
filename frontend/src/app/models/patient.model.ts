import { EntityId } from './common.model';

export interface Tooth {
  number: number;
  status: string;
}

/** Ligne de la liste des dossiers (champs résumés). */
export interface PatientSummary {
  id: EntityId;
  fileNumber?: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  phone?: string;
  email?: string;
  allergies: string[];
  updatedAt: string;
}

export interface Patient extends PatientSummary {
  address?: string;
  medicalHistory: string[];
  ongoingTreatments: string[];
  odontogram: Tooth[];
  createdBy?: { id: EntityId; firstName: string; lastName: string; title?: string };
  createdAt: string;
}

export interface PatientPage {
  patients: PatientSummary[];
  page: number;
  limit: number;
  total: number;
  pages: number;
}

/** Libellés des états d'une dent ; tout état inconnu s'affiche tel quel. */
export const TOOTH_STATUS_LABELS: Record<string, string> = {
  'non-renseigne': 'Non renseigné'
};
