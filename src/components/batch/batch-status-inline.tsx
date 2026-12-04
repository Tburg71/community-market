import { producerBatchStatusLine } from "@/lib/batch/producer-status-label";

type Props = {
  status: string;
  paused: boolean;
  className?: string;
};

export function BatchStatusInline({ status, paused, className = "" }: Props) {
  return (
    <span className={`capitalize ${className}`}>
      {producerBatchStatusLine(status, paused)}
    </span>
  );
}