export type ActivityPeriod = 'semaine' | 'mois';

export interface ActivityCounts {
  total: number;
  consultations: number;
  upcoming: number;
  cancelled: number;
}

export interface ActivityBucket extends ActivityCounts {
  key: string;
}

export interface ActivityStats {
  period: ActivityPeriod;
  from: string;
  totals: ActivityCounts & { cancellationRate: number; todayRemaining: number };
  series: ActivityBucket[];
}
