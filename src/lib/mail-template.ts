import { validatedMailAction, type TransactionalMail } from "./mail-content";
const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ]!,
  );

// Real HTML content and tables remain usable when a client blocks images.
// One optional CID logo; all meaning, navigation and branding also exist as text.
export function mailTemplate(message: TransactionalMail, appOrigin: string) {
  const action = validatedMailAction(message.action, appOrigin);
  const preheader = message.text
    .split(/\n\s*\n/)[0]
    .replace(/\s+/g, " ")
    .slice(0, 180);
  const paragraphs = message.text
    .split(/\n\s*\n/)
    .map(
      (block) =>
        `<p class="mail-copy" style="margin:0 0 24px;color:#435b59;font-size:16px;line-height:1.65;word-break:break-word;overflow-wrap:anywhere">${escape(block).replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escape(message.subject)}</title>
<style>
:root { color-scheme:light dark; supported-color-schemes:light dark; }
table { border-collapse:collapse; mso-table-lspace:0pt; mso-table-rspace:0pt; }
img { -ms-interpolation-mode:bicubic; }
.mail-brand { background-color:#e7f6f5 !important; color-scheme:light; }
.mail-logo-dark { display:none; max-height:0; overflow:hidden; mso-hide:all; }
.mail-button,.mail-button a { background-color:#00cbd3 !important; color:#142b29 !important; }
@media (prefers-color-scheme:dark) {
  .mail-brand { background-color:#18383e !important; }
  .mail-logo-light { display:none !important; }
  .mail-logo-dark { display:block !important; max-height:none !important; overflow:visible !important; }
  body,.mail-outer { background-color:#102b30 !important; }
  .mail-card,.mail-content { background-color:#18383e !important; }
  .mail-title { color:#f1f7f6 !important; }
  .mail-copy,.mail-meta { color:#cbdedc !important; }
  .mail-link { color:#9de5e7 !important; }
  .mail-footer { background-color:#18383e !important; color:#cbdedc !important; }
}
[data-ogsc] .mail-outer { background-color:#102b30 !important; }
[data-ogsc] .mail-card,[data-ogsc] .mail-content,[data-ogsc] .mail-footer { background-color:#18383e !important; }
[data-ogsc] .mail-title { color:#f1f7f6 !important; }
[data-ogsc] .mail-copy,[data-ogsc] .mail-meta,[data-ogsc] .mail-footer { color:#cbdedc !important; }
[data-ogsc] .mail-link { color:#9de5e7 !important; }
[data-ogsc] .mail-brand { background-color:#18383e !important; }
[data-ogsc] .mail-logo-light { display:none !important; }
[data-ogsc] .mail-logo-dark { display:block !important; max-height:none !important; overflow:visible !important; }
@media (max-width:480px) { .mail-gutter { padding:16px 10px !important; } .mail-content { padding:28px 24px !important; } .mail-brand,.mail-footer { padding-left:24px !important; padding-right:24px !important; } .mail-title { font-size:26px !important; } }
</style></head>
<body style="margin:0;padding:0;background:#f1f5f4;font-family:Arial,Helvetica,sans-serif;color:#142B29">
<div aria-hidden="true" style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${escape(preheader)}</div>
<table class="mail-outer" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f1f5f4"><tr><td class="mail-gutter" align="center" style="padding:32px 16px">
<!--[if mso]><table role="presentation" width="600"><tr><td><![endif]-->
<table class="mail-card" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width:600px;background:#ffffff;border-top:4px solid #00cbd3">
<tr><td class="mail-brand" bgcolor="#e7f6f5" style="padding:28px 36px;background-color:#e7f6f5"><img class="mail-logo-light" src="cid:mappindo-logo" alt="Mappindo" width="184" height="44" style="display:block;border:0;color:#142B29;font-size:24px;font-weight:bold"><!--[if !mso]><!--><div class="mail-logo-dark" style="display:none;max-height:0;overflow:hidden;mso-hide:all"><img src="cid:mappindo-logo-dark" alt="Mappindo" width="184" height="44" style="display:block;border:0;color:#EEF7F5;font-size:24px;font-weight:bold"></div><!--<![endif]--></td></tr>
<tr><td class="mail-content" bgcolor="#ffffff" style="padding:32px 36px 36px"><h1 class="mail-title" style="margin:0 0 24px;font-size:30px;line-height:1.25;letter-spacing:-.6px;color:#142B29">${escape(message.title)}</h1>
${paragraphs}
${action ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td class="mail-button" align="center" bgcolor="#00cbd3" style="border-radius:8px;mso-padding-alt:16px 24px"><a href="${escape(action.url)}" style="display:inline-block;padding:16px 24px;background-color:#00cbd3;border-radius:8px;color:#142b29;text-decoration:none;font-weight:bold;font-size:16px;line-height:1.3">${escape(action.label)}</a></td></tr></table><p class="mail-meta" style="margin:24px 0 0;color:#536b68;font-size:12px;line-height:1.6;word-break:break-all;overflow-wrap:anywhere">También puedes abrir este enlace:<br><a class="mail-link" href="${escape(action.url)}" style="color:#064b63;word-break:break-all;overflow-wrap:anywhere">${escape(action.url)}</a></p>` : ""}
</td></tr>
<tr><td class="mail-footer" bgcolor="#f1f5f4" style="padding:24px 36px;color:#435b59;font-size:13px;line-height:1.7;border-top:1px solid #a9c7c8"><strong>Mappindo</strong><br>Places are better with people</td></tr>
</table><!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}
