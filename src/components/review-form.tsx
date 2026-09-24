"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { Action } from "./action";
import { REVIEW_MIN, REVIEW_MAX, reviewInput } from "@/modules/reviews/domain";
import styles from "./reviews.module.css";
export function ReviewForm({ bookingId }: { bookingId: string }) {
  const [rating, setRating] = useState(0),
    [body, setBody] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [sent, setSent] = useState(false);
  const router = useRouter();
  if (sent)
    return (
      <p role="status">Reseña enviada. Gracias por compartir tu opinión.</p>
    );
  return (
    <form
      className={styles.form}
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        const parsed = reviewInput.safeParse({ rating, body });
        if (!parsed.success) {
          setError(
            `Elige de 1 a 5 estrellas y escribe entre ${REVIEW_MIN} y ${REVIEW_MAX} caracteres.`,
          );
          return;
        }
        setBusy(true);
        try {
          const r = await fetch(`/api/bookings/${bookingId}/review`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(parsed.data),
          });
          const data = await r.json();
          if (!r.ok) throw Error(data.error);
          setSent(true);
          router.refresh();
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "No pudimos enviar la reseña.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy} className={styles.rating}>
        <legend>Tu puntuación</legend>
        <div className={styles.stars}>
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                onChange={() => setRating(value)}
                required
                aria-label={`${value} ${value === 1 ? "estrella" : "estrellas"}`}
              />
              <Star
                aria-hidden="true"
                size={27}
                fill={value <= rating ? "currentColor" : "none"}
              />
            </label>
          ))}
        </div>
        <span aria-live="polite">
          {rating ? `${rating} de 5 estrellas` : "Elige una puntuación"}
        </span>
      </fieldset>
      <label htmlFor="review-body">Tu opinión del plan</label>
      <textarea
        id="review-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        minLength={REVIEW_MIN}
        maxLength={REVIEW_MAX}
        required
        disabled={busy}
        rows={5}
        aria-describedby="review-help"
      />
      <small id="review-help">
        {body.length}/{REVIEW_MAX} · Mínimo {REVIEW_MIN} caracteres. Una vez
        enviada, no podrás editarla.
      </small>
      {error && <p role="alert">{error}</p>}
      <div>
        <Action disabled={busy}>{busy ? "Enviando…" : "Enviar reseña"}</Action>
      </div>
    </form>
  );
}
