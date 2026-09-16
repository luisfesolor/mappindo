export type MailAction = { label: string; url: string };
const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

// Table layout and inline styles keep transactional mail readable without CSS support.
// Text stays a separate MIME alternative in sendMail; user content is always escaped.
export function mailTemplate(
  subject: string,
  text: string,
  action?: MailAction,
) {
  const safeAction =
    action && /^https?:\/\//i.test(action.url) ? action : undefined;
  const paragraphs = text
    .split(/\n\s*\n/)
    .filter(block => block.trim() !== subject && block.trim() !== safeAction?.url)
    .map(
      (block) =>
        `<p style="margin:0 0 20px;color:#435d55;font-size:15px;line-height:1.7;overflow-wrap:anywhere;${block.includes("\n") ? "padding:18px;background:#f0fbfb;border-radius:8px" : ""}">${escape(block).replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#eef6f4;font-family:Arial,Helvetica,sans-serif;color:#142b29">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#fff;border:1px solid #e0e8e3;border-radius:16px">
<tr><td style="padding:28px 32px;border-bottom:3px solid #00cbd3"><img src="cid:mappindo-logo" alt="Mappindo" width="152" style="display:block;height:auto"></td></tr>
<tr><td style="padding:32px"><h1 style="font-size:26px;line-height:1.3;margin:0 0 24px;color:#142b29">${escape(subject.replace(/ · Mappindo$/, ""))}</h1>
${paragraphs}
${safeAction ? `<table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#007c79" style="border-radius:8px"><a href="${escape(safeAction.url)}" style="display:inline-block;padding:15px 24px;color:#fff;text-decoration:none;font-weight:bold;font-size:15px">${escape(safeAction.label)}</a></td></tr></table>` : ""}
</td></tr><tr><td style="padding:24px 32px;border-top:1px solid #e0e8e3;background:#f0fbfb;color:#526a64;font-size:12px;line-height:1.7"><strong style="color:#004f50">Mappindo</strong><br>Conoce la ciudad con alguien que sí la vive.<br>Este mensaje está relacionado con tu cuenta o tus planes en Mappindo.</td></tr></table>
</td></tr></table></body></html>`;
}
