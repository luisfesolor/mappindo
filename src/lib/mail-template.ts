import { validatedMailAction, type TransactionalMail } from "./mail-content";
const escape = (value: string) => value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);

// Real HTML content and tables remain usable when a client blocks images.
// CID artwork contains only decorative shapes; no links or personal data.
export function mailTemplate(message: TransactionalMail, appOrigin: string) {
  const action = validatedMailAction(message.action, appOrigin);
  const paragraphs = message.text.split(/\n\s*\n/).map(block => `<p style="margin:0 0 22px;color:#435b59;font-size:16px;line-height:1.65;word-break:break-word;overflow-wrap:anywhere">${escape(block).replace(/\n/g, "<br>")}</p>`).join("");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(message.subject)}</title></head>
<body style="margin:0;padding:0;background:#f1f5f4;font-family:Arial,Helvetica,sans-serif;color:#142B29">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f1f5f4"><tr><td align="center" style="padding:28px 12px">
<!--[if mso]><table role="presentation" width="600"><tr><td><![endif]-->
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background:#ffffff">
<tr><td bgcolor="#ddf6f5" style="padding:32px 28px 20px"><img src="cid:mappindo-logo" alt="Mappindo" width="152" height="36" style="display:block;border:0;color:#142B29;font-size:24px;font-weight:bold"></td></tr>
<tr><td bgcolor="#ddf6f5" style="padding:0 28px 20px"><p style="margin:0;color:#225b5a;font-size:12px;font-weight:bold;letter-spacing:2px">DESCUBRE · CONECTA · COMPARTE</p></td></tr>
<tr><td bgcolor="#ddf6f5" style="padding:0;font-size:0;line-height:0"><img src="cid:mappindo-email-landscape" alt="" role="presentation" width="600" height="152" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr>
<tr><td style="padding:28px 28px 34px"><h1 style="margin:0 0 24px;font-size:30px;line-height:1.18;letter-spacing:-.6px;color:#142B29">${escape(message.title)}</h1>
${paragraphs}
${action ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" bgcolor="#00cbd3" style="border-radius:10px;mso-padding-alt:16px 24px"><a href="${escape(action.url)}" style="display:inline-block;padding:16px 24px;color:#142B29;text-decoration:none;font-weight:bold;font-size:16px;line-height:1.3">${escape(action.label)}</a></td></tr></table><p style="margin:22px 0 0;color:#536b68;font-size:12px;line-height:1.6;word-break:break-all">Si el botón no se abre, copia este enlace en tu navegador:<br><a href="${escape(action.url)}" style="color:#225b5a;word-break:break-all">${escape(action.url)}</a></p>` : ""}
</td></tr>
<tr><td bgcolor="#153e42" style="padding:28px;color:#ffffff;font-size:13px;line-height:1.7"><strong style="font-size:19px;color:#ffffff">Mappindo</strong><br>Places are better with people</td></tr>
</table><!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}
