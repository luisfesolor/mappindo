import Link from "next/link";
import Image from "next/image";
import { Compass, Mail, ShieldCheck } from "lucide-react";
import { legalDocuments } from "@/modules/legal/constants";
import { siteContact } from "@/lib/site-contact";

type FooterWaveLayer = "back" | "middle" | "front";

const footerWavePaint: Record<FooterWaveLayer, string> = {
  back: "#175b70",
  middle: "#146277",
  front: "#052b3b",
};

// Smooth periodic curves keep every crest round, including on ultrawide screens.
function wavePath(width: number, baseline: number, broadAmplitude: number, broadPeak: number, detailAmplitude: number, detailPeak: number, cycles = 1) {
  const segments = 12;
  const step = width / segments;
  const point = (x: number) => {
    const position = x / width * cycles;
    const broadAngle = 2 * Math.PI * (position - broadPeak);
    const detailAngle = 4 * Math.PI * (position - detailPeak);
    return {
      y: baseline - broadAmplitude * Math.cos(broadAngle) - detailAmplitude * Math.cos(detailAngle),
      slope: (2 * Math.PI * broadAmplitude * Math.sin(broadAngle) + 4 * Math.PI * detailAmplitude * Math.sin(detailAngle)) * cycles / width,
    };
  };
  const format = (value: number) => Number(value.toFixed(2));
  let path = `M0 ${format(point(0).y)}`;
  for (let index = 0; index < segments; index += 1) {
    const x0 = index * step;
    const x1 = x0 + step;
    const start = point(x0);
    const end = point(x1);
    path += `C${format(x0 + step / 3)} ${format(start.y + start.slope * step / 3)} ${format(x1 - step / 3)} ${format(end.y - end.slope * step / 3)} ${format(x1)} ${format(end.y)}`;
  }
  return `${path}V280H0Z`;
}

function FooterWave({ layer, wide, path }: { layer: FooterWaveLayer; wide?: boolean; path: string }) {
  return <svg className={`footer-relief-${wide ? "wide" : "standard"} footer-relief-${layer}`} viewBox={`0 0 ${wide ? 3440 : 1600} 280`} preserveAspectRatio="none">
    <path d={path} fill={footerWavePaint[layer]} />
  </svg>;
}

export function SiteFooter() {
  return <footer className="site-footer" data-motion="footer" data-motion-active="false">
    <div className="footer-relief" aria-hidden="true">
      <FooterWave layer="back" path={wavePath(1600, 95, 22, .26, 5, .69)} />
      <FooterWave layer="middle" path={wavePath(1600, 165, 18, .62, 5, .18)} />
      <FooterWave layer="front" path={wavePath(1600, 220, 14, .82, 4, .43)} />
      <FooterWave layer="back" wide path={wavePath(3440, 95, 22, .26, 5, .69, 2)} />
      <FooterWave layer="middle" wide path={wavePath(3440, 165, 18, .62, 5, .18, 2)} />
      <FooterWave layer="front" wide path={wavePath(3440, 220, 14, .82, 4, .43, 2)} />
    </div>
    <div className="footer-inner">
      <div className="footer-columns">
        <nav aria-label="Mappindo"><h2><Compass size={17} aria-hidden="true" />Explora</h2>
          <Link href="/hosts">Guías locales</Link><Link href="/saved">Guardados</Link>
        </nav>
        <nav aria-label="Documentos legales"><h2><ShieldCheck size={17} aria-hidden="true" />Legal</h2>
          <Link href={legalDocuments.USER_TERMS.path}>Términos de uso</Link>
          <Link href={legalDocuments.PRIVACY_POLICY.path}>Política de privacidad</Link>
          <Link href={legalDocuments.PROVIDER_TERMS.path}>Términos para guías y anfitriones</Link>
          <Link href={legalDocuments.RISK_ACKNOWLEDGEMENT.path}>Reconocimiento de riesgos y seguridad</Link>
        </nav>
        <div className="footer-contact"><h2><Mail size={17} aria-hidden="true" />Contacto</h2>
          <Link href="/contacto">Ayuda y contacto</Link>
          <span>Contacto general</span><a href={`mailto:${siteContact.general}`}><Mail size={15} aria-hidden="true" />{siteContact.general}</a>
          <span>Soporte · Privacidad · PQR</span><a href={`mailto:${siteContact.support}`}><Mail size={15} aria-hidden="true" />{siteContact.support}</a>
        </div>
      </div>
      <Link href="/" className="footer-brand" aria-label="Mappindo, inicio"><Image src="/brand/logo-admin.svg" alt="Mappindo" width={300} height={73} /></Link>
      <div className="footer-secondary"><small>© {new Date().getFullYear()} Mappindo</small></div>
    </div>
  </footer>;
}
