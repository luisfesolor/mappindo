import { Star } from "lucide-react";
import styles from "./reviews.module.css";

/** The same five-star scale for public reviews and the traveler's own review. */
export function ReviewRating({ rating }: { rating: number }) {
  return (
    <span
      className={styles.score}
      role="img"
      aria-label={`${rating} de 5 estrellas`}
    >
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          size={18}
          aria-hidden="true"
          fill={value <= rating ? "currentColor" : "none"}
        />
      ))}
    </span>
  );
}
