import React, { useState } from 'react';
import { businessIdentifier } from '../shared/task.js';
import { postJson, requireSubmissionResult, UnconfirmedResponseError } from './api.js';

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function FormExercise({ task, environment, config, taskAccepted }) {
  const [answer, setAnswer] = useState('');
  const [represent, setRepresent] = useState(false);
  const [performer, setPerformer] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState(false);
  const blocked = result?.ok || result?.deliveryUnknown;
  const id = businessIdentifier(task);
  const inputsReady = Boolean(config && id && answer && (!represent || /^\d{11}$/.test(performer)));
  function change(set, value) { set(value); setPreview(null); setConfirmed(false); setFeedback(null); }
  const inputs = { task, answer, performer: represent ? performer : '', environment: environment.id };
  async function prepare() {
    if (!inputsReady || busy) return;
    setBusy(true); setFeedback(null);
    try { setPreview(await postJson('/api/documents/preview', inputs, config)); }
    catch (e) { setFeedback({ error: true, text: e.message }); }
    finally { setBusy(false); }
  }
  async function send() {
    if (!inputsReady || !confirmed || blocked || busy || !taskAccepted || !config.documentConfigured) return;
    setBusy(true); setFeedback(null);
    try {
      const next = requireSubmissionResult(await postJson('/api/documents/send', { ...inputs, confirmTestData: true }, config), environment.id);
      setResult(next);
      setFeedback({ error: !next.ok, text: next.ok
        ? 'PDF-kopien fikk positivt HTTP-svar. Kontroller at oppgaven er utført og at kopien vises på Helsenorge.'
        : next.deliveryUnknown ? 'Ukjent levering. Sjekk oppgaven og dokumentet før nytt forsøk.'
          : 'Skjema-API-et avviste forespørselen. Kontroller tilgang og oppgavekobling.' });
    } catch (e) {
      if (e instanceof UnconfirmedResponseError || e.code === 'delivery_unknown') {
        setResult({ deliveryUnknown: true });
        setFeedback({ error: true, text: 'Ukjent levering. Kontroller i Helsenorge før nytt forsøk.' });
      } else setFeedback({ error: true, text: e.message });
    } finally { setBusy(false); }
  }
  return <>
    <div className="page-heading"><div><p className="eyebrow">EKSTERN SKJEMAUTFYLLER</p><h1>Utfylling og PDF-kopi</h1><p>Øv lokalt med et syntetisk svar, eller send innbyggers testkopi til {environment.label}.</p></div></div>
    <section className="card settings-card">
      <p><strong>Dette er ei separat øving for PDF-kopien.</strong> Ved faktisk bruk skjer utfyllingen hos leverandøren etter sømløst OIDC-uthopp. Denne øvingen tester ikke uthopp, innlogging eller levering av det egentlige svaret til helseaktøren.</p>
      <p className="wrap"><b>Oppgavens UUID:</b> <code>{id ?? 'Mangler'}</code></p>
      <fieldset disabled={busy || blocked} className="editor-fieldset">
        <div className="field"><label htmlFor="synthetic-answer">Vil du ha mer informasjon om testavtalen?</label>
          <select id="synthetic-answer" value={answer} onChange={e => change(setAnswer, e.target.value)}><option value="">Velg et testsvar</option><option value="yes">Ja</option><option value="no">Nei</option><option value="unsure">Usikker</option></select></div>
        <label className="checkbox-label"><input type="checkbox" checked={represent} onChange={e => change(setRepresent, e.target.checked)}/> <span>Øv med en syntetisk representant. Dette er ikke bevis på fullmakt.</span></label>
        {represent && <div className="field"><label htmlFor="synthetic-author">Representantens syntetiske fødselsnummer</label><input id="synthetic-author" inputMode="numeric" maxLength={11} value={performer} onChange={e => change(setPerformer, e.target.value)}/></div>}
        <div className="button-row"><button className="button secondary" onClick={prepare} disabled={!inputsReady}>Lag PDF og FHIR JSON</button></div>
      </fieldset>
      {preview && <div className="button-row">
        <button className="button secondary" onClick={() => download(new Blob([Uint8Array.from(atob(preview.pdf), c => c.charCodeAt(0))], { type: 'application/pdf' }), 'syntetisk-skjema.pdf')}>Last ned PDF</button>
        <button className="button secondary" onClick={() => download(new Blob([JSON.stringify(preview.document, null, 2)], { type: 'application/fhir+json' }), 'DocumentReference.json')}>Last ned DocumentReference</button>
      </div>}
      <p className="muted">{!config?.documentConfigured ? 'For å sende, konfigurer separat Skjema-scope i .env. Lokal øving trenger ikke tilgang.' : !taskAccepted ? 'Send først oppgaven til denne testpersonen i samme miljø og nettleserøkt.' : 'Innsending går til det faste Skjema-API-et i valgt testmiljø.'}</p>
      <label className="checkbox-label confirmation"><input type="checkbox" checked={confirmed} disabled={!preview || busy || blocked || !taskAccepted || !config?.documentConfigured} onChange={e => setConfirmed(e.target.checked)} /><span>Jeg bekrefter at både oppgaven og PDF-kopien bare har syntetiske testdata.</span></label>
      <button className="button primary" onClick={send} disabled={!preview || !confirmed || !inputsReady || !taskAccepted || !config?.documentConfigured || blocked || busy}>Send PDF-kopi til {environment.label}</button>
      {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      {result?.status && <p className="wrap"><b>HTTP {result.status}</b>{result.correlationId && <> · Korrelasjons-ID <code>{result.correlationId}</code></>}</p>}
      {result?.body?.issue && <pre>{JSON.stringify(result.body, null, 2)}</pre>}
    </section>
  </>;
}
