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

/** Auteur d'une action (dossier créé ou modifié). */
export interface Author {
  id: EntityId;
  firstName: string;
  lastName: string;
  title?: string;
}

/** Une modification du dossier : qui, quand, et quelles rubriques (jamais les valeurs). */
export interface HistoryEntry {
  at: string;
  by: Author | null;
  fields: string[];
}

export interface Patient extends PatientSummary {
  address?: string;
  medicalHistory: string[];
  ongoingTreatments: string[];
  odontogram: Tooth[];
  history?: HistoryEntry[];
  createdBy?: Author;
  createdAt: string;
}

/** Ce que le dentiste peut modifier : rubriques médicales et état des dents. */
export interface PatientUpdate {
  medicalHistory?: string[];
  allergies?: string[];
  ongoingTreatments?: string[];
  odontogram?: Tooth[];
}

export interface PatientPage {
  patients: PatientSummary[];
  page: number;
  limit: number;
  total: number;
  pages: number;
}

/** États possibles d'une dent (les mêmes que côté API). */
export const TOOTH_STATUSES = [
  'non-renseigne', 'saine', 'carie', 'obturee', 'couronne',
  'devitalisee', 'implant', 'absente', 'a-surveiller'
];

/** Numérotation FDI des dents permanentes, indépendante des données du dossier. */
export const TOOTH_NUMBERS = Array.from({ length: 32 }, (_, index) =>
  (Math.floor(index / 8) + 1) * 10 + (index % 8) + 1
);

/** Libellés des états d'une dent ; tout état inconnu s'affiche tel quel. */
export const TOOTH_STATUS_LABELS: Record<string, string> = {
  'non-renseigne': 'Non renseigné',
  'saine': 'Saine',
  'carie': 'Carie',
  'obturee': 'Obturée',
  'couronne': 'Couronne',
  'devitalisee': 'Dévitalisée',
  'implant': 'Implant',
  'absente': 'Absente',
  'a-surveiller': 'À surveiller'
};

/** Compte en ligne d'un patient, rattaché à son dossier par le dentiste. */
export interface LinkedAccount {
  id: EntityId;
  firstName: string;
  lastName: string;
  email: string;
}

/** Champs envoyés pour créer un dossier patient (téléphone ou e-mail obligatoire). */
export interface NewPatient {
  firstName: string;
  lastName: string;
  birthDate: string;
  phone?: string;
  email?: string;
  address?: string;
  allergies: string[];
  medicalHistory: string[];
  ongoingTreatments: string[];
}
