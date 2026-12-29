import type { OrderStatus } from "@prisma/client";

export type ActivityOrderRow = {
  id: string;
  displayRef: string;
  productTitle: string;
  producerName: string;
  detailLine: string;
  pickupLine: string;
  placedLine: string;
  status: OrderStatus;
  statusLabel: string;
  href: string;
  sortAt: string;
};

export type ActivityBidRow = {
  id: string;
  productTitle: string;
  producerName: string;
  bidAmountLabel: string;
  currentHighLabel: string;
  statusLabel: string;
  pickupLine: string;
  href: string;
  sortAt: string;
};

export type ActivityQueueRow = {
  id: string;
  productTitle: string;
  producerName: string;
  position: number;
  targetDateLabel: string;
  statusLabel: string;
  href: string;
  sortAt: string;
};

export type ActivitySection<T> = {
  active: T[];
  past: T[];
};

export type MemberActivityDto = {
  orders: ActivitySection<ActivityOrderRow>;
  bids: ActivitySection<ActivityBidRow>;
  queue: ActivitySection<ActivityQueueRow>;
};