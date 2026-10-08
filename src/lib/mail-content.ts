export const mailTypes = [
  "verification",
  "password-reset",
  "booking-confirmed-traveler",
  "booking-confirmed-creator",
  "booking-cancelled-traveler",
  "booking-cancelled-creator",
  "contact-general",
  "contact-support",
  "contact-privacy",
] as const;
export type MailType = (typeof mailTypes)[number];
export type MailAction = { label: string; url: string };
export type TransactionalMail = {
  type: MailType;
  subject: string;
  title: string;
  text: string;
  action?: MailAction;
};

export function bookingMail({
  cancelled,
  creator,
  details,
  url,
}: {
  cancelled: boolean;
  creator: boolean;
  details: string;
  url: string;
}): TransactionalMail {
  const title = cancelled
    ? "Reserva cancelada."
    : creator
      ? "Tienes una nueva reserva confirmada."
      : "Tu reserva está confirmada.";
  return {
    type: `booking-${cancelled ? "cancelled" : "confirmed"}-${creator ? "creator" : "traveler"}`,
    subject: `${cancelled ? "Reserva cancelada" : creator ? "Nueva reserva confirmada" : "Reserva confirmada"} · Mappindo`,
    title,
    text: `${details}\n\n${cancelled ? (creator ? "Los cupos vuelven a estar disponibles. Puedes revisar las reservas de tus planes." : "Tus cupos se han liberado. Puedes consultar el detalle de la cancelación en tu reserva.") : creator ? "Revisa los detalles para preparar el encuentro con tus viajeros." : "Revisa el punto de encuentro y los detalles antes de tu salida."}\n\nNo se ha realizado ningún cobro online.`,
    action: {
      label: creator ? "Ver reservas de mis planes" : "Ver mi reserva",
      url,
    },
  };
}

export function contactMail(
  input: {
    reason: "GENERAL" | "SUPPORT" | "PRIVACY_PQR";
    name: string;
    email: string;
    message: string;
  },
  label: string,
): TransactionalMail {
  const titleLabel = label.charAt(0).toLowerCase() + label.slice(1);
  return {
    type: (
      {
        GENERAL: "contact-general",
        SUPPORT: "contact-support",
        PRIVACY_PQR: "contact-privacy",
      } as const
    )[input.reason],
    subject: `[Mappindo · Contacto] ${label}`,
    title: `Nuevo mensaje: ${titleLabel}.`,
    text: `Motivo: ${label}\nNombre: ${input.name}\nCorreo electrónico: ${input.email}\n\nMensaje:\n${input.message}\n\nResponde al correo indicado por la persona para continuar la conversación.`,
  };
}

export function authenticationMail(
  type: "verification" | "password-reset",
  url: string,
): TransactionalMail {
  return type === "verification"
    ? {
        type,
        subject: "¡Un paso más para empezar en Mappindo!",
        title: "Verifica tu correo y empieza a descubrir.",
        text: "Confirma tu correo para activar tu cuenta. Después, inicia sesión para descubrir planes o compartir tu ciudad.\n\nSi no creaste esta cuenta, ignora el mensaje. No compartas este enlace.",
        action: { label: "Verificar mi correo", url },
      }
    : {
        type,
        subject: "Te ayudamos a volver a Mappindo",
        title: "Volvamos a tus planes.",
        text: "Recibimos una solicitud para cambiar tu contraseña. Usa el enlace para crear una nueva y volver a entrar.\n\nEl enlace caduca en una hora. Al guardar la nueva contraseña, cerraremos tus sesiones anteriores.\n\nSi no solicitaste este cambio, ignora este mensaje. Tu contraseña seguirá siendo la misma. No compartas este enlace.",
        action: { label: "Crear nueva contraseña", url },
      };
}

/** Actions are always absolute URLs on the configured application origin. */
export function validatedMailAction(
  action: MailAction | undefined,
  appOrigin: string,
) {
  if (!action) return undefined;
  try {
    const url = new URL(action.url);
    const origin = new URL(appOrigin);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
    if (
      url.origin !== origin.origin ||
      url.username ||
      url.password ||
      !["http:", "https:"].includes(url.protocol) ||
      (url.protocol !== "https:" && !local) ||
      /[\u0000-\u001f\u007f]/.test(action.url)
    )
      return undefined;
    return { ...action, url: url.href };
  } catch {
    return undefined;
  }
}

export function mailText(message: TransactionalMail, appOrigin: string) {
  const action = validatedMailAction(message.action, appOrigin);
  return `${message.title}\n\n${message.text}${action ? `\n\n${action.label}: ${action.url}` : ""}\n\nMappindo\nPlaces are better with people`;
}
