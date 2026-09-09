import { BadgeCheck, Compass, MapPin } from "lucide-react";
export function HostType({ type }: { type: string }) {
  const guide = type === "PROFESSIONAL_GUIDE";
  const Icon = guide ? Compass : MapPin;
  return (
    <span className="host-type">
      <Icon size={17} />
      {guide ? "Guía profesional" : "Anfitrión local"}
    </span>
  );
}
export function IdentityStatus({ verified }: { verified: boolean }) {
  return (
    <span className={`identity-status ${verified ? "is-verified" : ""}`}>
      {verified && <BadgeCheck size={18} />}Identidad{" "}
      {verified ? "verificada" : "sin verificar"}
    </span>
  );
}
