export type TriageCard = {
  id: string;
  title: string;
  description: string;
  href: string;
  reviewLabel?: string;
};

export type TriageSnapshot = {
  openItems: TriageCard[];
  signals: TriageCard[];
};