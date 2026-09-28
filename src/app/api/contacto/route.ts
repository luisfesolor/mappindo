import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { sendMail } from "@/lib/mail";
import { limitPublicRequest } from "@/lib/rate-limit";
import { siteContact } from "@/lib/site-contact";
import { contactInput, contactReasons } from "@/modules/contact/domain";

export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const input = contactInput.parse(await jsonInput(request));
    await limitPublicRequest(request, "contact-message", 3, 30);
    const to = input.reason === "GENERAL" ? siteContact.general : siteContact.support;
    const label = contactReasons.find(([reason]) => reason === input.reason)![1];
    await sendMail(
      to,
      `[Mappindo · Contacto] ${label}`,
      `Motivo: ${label}\nNombre: ${input.name}\nCorreo electrónico: ${input.email}\n\nMensaje:\n${input.message}`,
    );
    return Response.json({ sent: true });
  } catch (error) {
    return failure(error);
  }
}
