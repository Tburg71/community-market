import type { AuctionStatus, BidStatus } from "@prisma/client";

export type MemberBidDetailDto = {
  ref: string;
  auctionId: string;
  productId: string;
  productName: string;
  producerName: string;
  statusLabel: string;
  endsAt: string;
  auctionStatus: AuctionStatus;
  confirmWindowHours: number;
  yourBidCents: number;
  yourBidLabel: string;
  currentHighCents: number | null;
  currentHighDisplayLine: string;
  lotLine: string;
  minimumBidCents: number;
  minimumBidLabel: string;
  canRebid: boolean;
  showBidForm: boolean;
  isWinning: boolean;
  bidStatus: BidStatus;
  canConfirmWin: boolean;
  confirmDeadlineAt: string | null;
  deliveryEligible: boolean;
  orderRef: string | null;
  confirmTotalLabel: string | null;
};