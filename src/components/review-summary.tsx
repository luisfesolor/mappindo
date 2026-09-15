import { Star } from "lucide-react";
import { reputationLabel } from "@/modules/reviews/domain";
import styles from "./reviews.module.css";
export function ReviewSummary({
  average,
  count,
  verified = false,
}: {
  average: number | null;
  count: number;
  verified?: boolean;
}) {
  const label = reputationLabel(average, count, verified);
  return label ? (
    <p className={styles.summary}>
      <Star size={18} aria-hidden="true" fill="currentColor" />
      {label}
    </p>
  ) : null;
}
