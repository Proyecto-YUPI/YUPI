function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

// Filas del correo según el formato recibido (piloto nuevo o formulario anterior).
function rowsFor(values) {
  const rows = [['Nombre', values.name]];
  if (values.business) rows.push(['Negocio', values.business]);
  if (values.mode === 'pilot') {
    rows.push(['WhatsApp', values.whatsapp, `https://wa.me/${values.whatsappDigits}`]);
    if (values.city) rows.push(['Ciudad', values.city]);
    rows.push(['Rubro', values.industry]);
    if (values.email) rows.push(['Correo', values.email]);
    if (values.message) rows.push(['¿Qué le gustaría mejorar?', values.message]);
    rows.push(['Consentimiento', 'Aceptó el uso de sus datos para contactarle sobre el piloto']);
    rows.push(['Idioma de la página', values.locale === 'en' ? 'Inglés' : 'Español']);
  } else {
    rows.push(['Correo', values.email]);
    rows.push(['Industria', values.industry]);
    rows.push(['¿Qué le gustaría mejorar?', values.message]);
  }
  return rows;
}

const label = 'margin:0 0 5px;font-size:10px;line-height:14px;font-weight:700;letter-spacing:1px;color:#718278;text-transform:uppercase;';

export function buildDemoRequestEmail(values) {
  const rows = rowsFor(values);
  const name = escapeHtml(values.name);
  const business = escapeHtml(values.business || '');
  const title = values.mode === 'pilot' ? 'Nueva solicitud del programa piloto' : 'Nueva solicitud de demostración';

  const rowHtml = rows.map(([key, value, href], index) => {
    const safe = escapeHtml(value).replace(/\r?\n/g, '<br>');
    const content = href ? `<a href="${escapeHtml(href)}" style="color:#078864;text-decoration:underline;">${safe}</a>` : safe;
    const border = index < rows.length - 1 ? 'border-bottom:1px solid #e8f0eb;' : '';
    return `<tr><td style="padding:15px 17px;${border}">
                    <p style="${label}">${escapeHtml(key)}</p>
                    <p style="margin:0;font-size:15px;line-height:22px;color:#172033;">${content}</p>
                  </td></tr>`;
  }).join('\n                  ');

  const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} · YUPPI</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f1faf4;font-family:Arial,Helvetica,sans-serif;color:#172033;">
    <div style="display:none;font-size:1px;line-height:1px;color:#f1faf4;max-height:0;max-width:0;opacity:0;overflow:hidden;">
      ${title}: ${name}${business ? ` · ${business}` : ""}.
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#f1faf4;">
      <tr>
        <td align="center" style="padding:32px 14px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid #e1eee5;border-radius:16px;">
            <tr>
              <td style="padding:26px 30px 22px;border-bottom:1px solid #e8f0eb;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td valign="middle" style="padding-right:12px;">
                      <img src="cid:yuppi-logo" width="52" height="48" alt="YUPPI" style="display:block;width:52px;height:48px;border:0;outline:none;text-decoration:none;">
                    </td>
                    <td valign="middle" style="font-size:25px;line-height:30px;font-weight:800;letter-spacing:-1px;color:#172033;">
                      yu<span style="color:#0bb7a5;">pp</span>i
                    </td>
                  </tr>
                </table>
                <p style="margin:20px 0 5px;font-size:11px;line-height:16px;font-weight:700;letter-spacing:1.5px;color:#078b6d;text-transform:uppercase;">Contacto comercial</p>
                <h1 style="margin:0;font-size:24px;line-height:31px;font-weight:700;color:#172033;">${title}</h1>
                <p style="margin:8px 0 0;font-size:14px;line-height:21px;color:#5d7064;">Una persona quiere conversar sobre cómo mejorar su operación.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 30px 30px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border:1px solid #e1eee5;border-radius:12px;border-collapse:separate;">
                  ${rowHtml}
                </table>
                <p style="margin:18px 0 0;font-size:12px;line-height:18px;color:#718278;">${values.mode === 'pilot' ? `Contacta a ${name} por WhatsApp${values.email ? ' o responde a este correo' : ''}.` : `Puedes responder a este correo para contactar a ${name}.`}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 30px;background-color:#f7fbf8;border-top:1px solid #e8f0eb;border-radius:0 0 16px 16px;">
                <p style="margin:0;font-size:11px;line-height:17px;color:#718278;">YUPPI · Tu negocio, en una conversación · Hecho en Bolivia</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `${title} · YUPPI`,
    '',
    ...rows.map(([key, value]) => `${key}: ${value}`),
  ].join('\n');

  return { html, text };
}
