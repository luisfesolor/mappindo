import { ContactForm } from "@/components/contact-form";
import { siteContact } from "@/lib/site-contact";
import { AccentEnding } from "@/components/accent-dot";
import { Mail } from "lucide-react";

import { publicMetadata } from "@/lib/site-metadata";
export function generateMetadata() {
  return publicMetadata("Ayuda y contacto", "Contacta con Mappindo para consultas sobre tu cuenta, planes, reservas, soporte y privacidad.", "/contacto");
}

export default function Contacto() {
  return (
    <section className="contact-page page-shell">
      <div className="contact-inner wrap">
        <div className="contact-intro">
          <p className="eyebrow">AYUDA Y CONTACTO</p>
          <h1><AccentEnding text="Estamos para ayudarte." /></h1>
          <p className="contact-lead">Si tienes una pregunta sobre Mappindo o necesitas ayuda con tu cuenta, un plan o una reserva, escríbenos.</p>
          <div className="contact-channels">
            <div className="contact-channel">
              <span>CONTACTO GENERAL</span>
              <a href={`mailto:${siteContact.general}`}><Mail size={18} aria-hidden="true" />{siteContact.general}</a>
            </div>
            <div className="contact-channel">
              <span>SOPORTE · PRIVACIDAD · PQR</span>
              <a href={`mailto:${siteContact.support}`}><Mail size={18} aria-hidden="true" />{siteContact.support}</a>
            </div>
          </div>
        </div>
        <ContactForm />
      </div>
    </section>
  );
}
