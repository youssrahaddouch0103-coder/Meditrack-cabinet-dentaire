import { EntityId } from './common.model';

export const PLAN_STATUS_LABELS = { propose: 'Proposé', accepte: 'Accepté', refuse: 'Refusé' } as const;
export type TreatmentPlanStatus = keyof typeof PLAN_STATUS_LABELS;

export interface TreatmentItemInput {
  tooth: number;
  procedure: string;
  sessions: number;
  rateCents: number;
}

export interface TreatmentPlan {
  id: EntityId;
  status: TreatmentPlanStatus;
  items: (TreatmentItemInput & { amountCents: number })[];
  totalCents: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}
