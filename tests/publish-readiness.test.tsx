import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PublishReadiness } from "@/components/publish-readiness";
import { missingProviderApproval, requiresVerification } from "@/modules/tours/policy";

it.each(["LOCAL_HOST", "PROFESSIONAL_GUIDE"])("shows identity once and a separated CTA for %s", type => {
  const html=renderToStaticMarkup(<PublishReadiness provider={{type,verifications:[]}} hasCover />);
  expect(html).toContain("Tu borrador está listo para guardar");
  expect(html.match(/identidad/g)).toHaveLength(1);
  expect(html).toContain('class="publish-readiness-action"');
  expect(html).toContain('/provider?edit=1#verification');
  expect(html).not.toMatch(/acreditación|profesional pendiente/);
});
it.each(["PENDING", "REJECTED", "APPROVED"])("represents identity state %s accurately", status => {
  const provider={type:"PROFESSIONAL_GUIDE",verifications:[{kind:"IDENTITY",status},{kind:"PROFESSIONAL",status:"PENDING"}]};
  const html=renderToStaticMarkup(<PublishReadiness provider={provider} hasCover />);
  expect(html).not.toContain("acreditación");
  expect(html).not.toContain("Completar perfil");
  if(status==="PENDING") {expect(html).toContain("está en revisión");expect(html).not.toContain("<a");}
  if(status==="REJECTED") expect(html).toContain("Revisar identidad");
  if(status==="APPROVED") {expect(html).not.toMatch(/en revisión|correcciones|verificar tu identidad/);expect(missingProviderApproval(provider)).toBeNull();}
});
it("only identity revocation affects publication requirements",()=>{
  expect(requiresVerification("PROFESSIONAL_GUIDE", "IDENTITY")).toBe(true);
  expect(requiresVerification("PROFESSIONAL_GUIDE", "PROFESSIONAL")).toBe(false);
});
