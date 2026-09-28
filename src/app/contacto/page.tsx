import { ContactForm } from "@/components/contact-form";
import { siteContact } from "@/lib/site-contact";

export const metadata = { title: "Ayuda y contacto" };

export default function Contacto() {
  return (
    <section className="contact-page">
      <div className="contact-inner wrap">
        <div className="contact-intro">
          <p className="eyebrow">AYUDA Y CONTACTO</p>
          <h1>Estamos para ayudarte.</h1>
          <p className="contact-lead">Si tienes una pregunta sobre Mappindo o necesitas ayuda con tu cuenta, un plan o una reserva, escríbenos.</p>
          <div className="contact-channels">
            <div className="contact-channel">
              <span>CONTACTO GENERAL</span>
              <a href={`mailto:${siteContact.general}`}>{siteContact.general}</a>
            </div>
            <div className="contact-channel">
              <span>SOPORTE · PRIVACIDAD · PQR</span>
              <a href={`mailto:${siteContact.support}`}>{siteContact.support}</a>
            </div>
          </div>
        </div>
        <ContactForm />
      </div>
    </section>
  );
}
