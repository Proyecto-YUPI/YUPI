#!/usr/bin/env node
// Herramienta administrativa LOCAL para las solicitudes comerciales. No expone ninguna API pública.
// Uso en producción:  docker exec -it <contenedor> node server/leads-cli.js <comando>
//
//   stats                                 contadores por estado de notificación
//   list [--status pending|failed|dead|sent] [--limit N] [--full]   (por defecto el WhatsApp sale enmascarado)
//   show <id>                             una solicitud completa
//   export --out <archivo> [--format csv|json]   (archivo con permisos 0600; usa --stdout para imprimir)
//   notify-pending                        intenta ahora los avisos pendientes (requiere variables de Resend)
//   requeue <id> | requeue --all-dead     vuelve a poner en cola avisos fallidos
//   delete <id> | delete-whatsapp <dígitos>   elimina solicitudes (derecho de supresión)
//   purge --older-than-days N [--dry-run] elimina solicitudes más antiguas que N días
//   backup <archivo>                      copia consistente de la base (el destino no debe existir)
import { chmodSync, writeFileSync } from 'node:fs';
import { createNotifier } from './notifier.js';
import { openStore } from './lead-store-factory.js';

const [command, ...rest] = process.argv.slice(2);
const flags = {};
const positional = [];
for (let i = 0; i < rest.length; i += 1) {
  if (rest[i].startsWith('--')) {
    const key = rest[i].slice(2);
    flags[key] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
  } else positional.push(rest[i]);
}

const mask = (digits) => (digits ? `${'•'.repeat(Math.max(0, digits.length - 3))}${digits.slice(-3)}` : '');
const csvCell = (value) => {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; // evita fórmulas al abrir en hojas de cálculo
  return `"${text.replaceAll('"', '""')}"`;
};
const COLUMNS = ['id', 'created_at', 'mode', 'name', 'business', 'whatsapp', 'city', 'industry', 'email', 'message', 'locale', 'consent_at', 'notify_status', 'notify_attempts', 'last_error', 'notified_at'];

function usage() {
  console.log('Comandos: stats | list | show <id> | export | notify-pending | requeue | delete | delete-whatsapp | purge | backup\nVer el encabezado de server/leads-cli.js.');
  process.exit(command ? 1 : 0);
}

const store = openStore();
try {
  switch (command) {
    case 'stats': console.log(JSON.stringify(await store.stats(), null, 2)); break;
    case 'list': {
      const rows = await store.list({ status: flags.status === true ? undefined : flags.status, limit: Number(flags.limit || 50) });
      for (const r of rows) {
        console.log([r.id, r.created_at, r.notify_status, `intentos=${r.notify_attempts}`, r.name, flags.full ? r.whatsapp : mask(r.whatsapp_digits), r.industry, r.last_error ?? ''].join('\t'));
      }
      console.log(`(${rows.length} filas)`);
      break;
    }
    case 'show': {
      const row = await store.getLead(positional[0]);
      if (!row) { console.error('No existe.'); process.exitCode = 1; } else console.log(JSON.stringify(row, null, 2));
      break;
    }
    case 'export': {
      const rows = await store.all();
      const format = flags.format === 'json' ? 'json' : 'csv';
      const body = format === 'json'
        ? JSON.stringify(rows, null, 2)
        : [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => csvCell(r[c])).join(','))].join('\n');
      if (flags.stdout) console.log(body);
      else if (typeof flags.out === 'string') { writeFileSync(flags.out, body, { mode: 0o600, flag: 'wx' }); try { chmodSync(flags.out, 0o600); } catch { /* Windows */ } console.log(`Exportadas ${rows.length} solicitudes a ${flags.out} (permisos 0600). Bórralo cuando termines.`); }
      else { console.error('Indica --out <archivo> (o --stdout).'); process.exitCode = 1; }
      break;
    }
    case 'notify-pending': {
      const notifier = createNotifier({ store });
      await notifier.tick(Number.MAX_SAFE_INTEGER);
      console.log(JSON.stringify(await store.stats()));
      break;
    }
    case 'requeue': console.log(`${flags['all-dead'] ? await store.requeueDead() : await store.requeue(positional[0])} solicitudes vueltas a poner en cola`); break;
    case 'delete': console.log(`${await store.deleteLead(positional[0])} eliminadas`); break;
    case 'delete-whatsapp': {
      const digits = String(positional[0] ?? '').replace(/\D/g, '');
      if (digits.length < 7) { console.error('Indica el número completo.'); process.exitCode = 1; break; }
      console.log(`${await store.deleteByDigits(digits)} eliminadas`);
      break;
    }
    case 'purge': {
      const days = Number(flags['older-than-days']);
      if (!Number.isFinite(days) || days < 1) { console.error('Indica --older-than-days N (N ≥ 1).'); process.exitCode = 1; break; }
      const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();
      if (flags['dry-run']) console.log(`${await store.countOlderThan(cutoff)} solicitudes se eliminarían (anteriores a ${cutoff}).`);
      else console.log(`${await store.purgeOlderThan(cutoff)} solicitudes eliminadas (anteriores a ${cutoff}).`);
      break;
    }
    case 'backup': {
      if (!positional[0]) { console.error('Indica el archivo de destino.'); process.exitCode = 1; break; }
      console.log(`Copia creada: ${await store.backupTo(positional[0])}`);
      break;
    }
    default: usage();
  }
} finally {
  store.close();
}
