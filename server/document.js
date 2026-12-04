import { SYSTEMS, businessIdentifier } from '../shared/task.js';

export const ANSWERS = Object.freeze({ yes: 'Ja', no: 'Nei', unsure: 'Usikker' });

// Small dependency-free, deterministic PDF for the single synthetic exercise.
// All written bytes are printable ASCII; dynamic text is fixed enum/UUID data.
export function makePdf(identifier, answer, represented) {
  const escape = text => text.replace(/([()\\])/g, '\\$1');
  const lines = ['TEST - Ekstern skjemautfyller', 'Kun syntetiske data - ikke et klinisk dokument.',
    'Oppgave: ' + identifier, 'Vil du ha mer informasjon om testavtalen?', 'Testsvar: ' + ANSWERS[answer],
    represented ? 'Utfylt av: Syntetisk representant' : 'Utfylt av: Syntetisk testinnbygger'];
  const stream = 'BT /F1 13 Tf 45 780 Td 22 TL ' + lines.map((line, i) => (i ? 'T* ' : '') + '(' + escape(line) + ') Tj').join('\n') + ' ET\n';
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Length ' + Buffer.byteLength(stream) + ' >>\nstream\n' + stream + 'endstream'];
  let result = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => { const offset = Buffer.byteLength(result); result += (i + 1) + ' 0 obj\n' + body + '\nendobj\n'; return offset; });
  const xref = Buffer.byteLength(result);
  return Buffer.from(result + 'xref\n0 6\n0000000000 65535 f \n' + offsets.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')
    + 'trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n' + xref + '\n%%EOF\n');
}

export function buildDocument(task, { answer, performer } = {}, timestamp = new Date().toISOString()) {
  const id = businessIdentifier(task);
  const subject = task?.owner?.identifier;
  if (!id || subject?.system !== SYSTEMS.fnr || !/^\d{11}$/.test(subject?.value ?? '')) throw new Error('Oppgaven må ha en UUID og en syntetisk testperson.');
  if (!Object.hasOwn(ANSWERS, answer)) throw new Error('Velg et syntetisk testsvar.');
  if (!/^\d{11}$/.test(performer ?? '') && performer !== '') throw new Error('Representantens syntetiske ID skal ha 11 siffer, eller stå tom.');
  const author = performer || subject.value;
  const pdf = makePdf(id, answer, author !== subject.value);
  const doc = {
    resourceType: 'DocumentReference', status: 'current', docStatus: 'final',
    subject: { type: 'Patient', identifier: { system: SYSTEMS.fnr, value: subject.value } },
    author: [{ type: 'Patient', identifier: { system: SYSTEMS.fnr, value: author } }],
    date: timestamp, description: 'Svar på syntetisk testskjema',
    content: [{ attachment: { contentType: 'application/pdf', data: pdf.toString('base64'), size: pdf.length, title: 'Testskjema.pdf' } }],
    context: { related: [{ type: 'Task', identifier: { system: SYSTEMS.uuid, value: 'urn:uuid:' + id } }] },
  };
  return { document: doc, pdf: pdf.toString('base64') };
}
