import { EntityId } from './common.model';
import { Author } from './patient.model';

export interface PrescriptionItem {
  medication: string;
  dosage: string;
  duration: string;
}

export interface PrescriptionInput {
  items: PrescriptionItem[];
  notes?: string;
}

export interface Prescription {
  id: EntityId;
  number: string;
  verificationCode: string;
  issuedAt: string;
  dentist: Author | null;
  items: PrescriptionItem[];
  notes: string;
  createdAt: string;
}

export interface PrescriptionVerification {
  valid: boolean;
  number: string;
  issuedAt: string;
  dentist: Author | null;
  lineCount: number;
}
