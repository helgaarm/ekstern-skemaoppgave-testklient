# Eksempelkode for ekstern skjemaoppgave

Som i [informasjonsoppgave-appen](https://github.com/helgaarm/informasjons-oppgave-testklient/blob/main/docs/implementasjonsguide-informasjonsoppgaver.md) viser eksemplene hva du kan gjenbruke i eget system. Forskjellen er at Task peker til **leverandørens skjemautfyller**, ikke til en informasjonslenke eller en skjemadefinisjon hos Helsenorge.

## 1. Opprett oppgaven (Node.js eller C#)

**Node.js:** Kjør [eksempelkoden](examples/build-external-form-task.js) fra repoet:

```sh
npm ci --ignore-scripts
node docs/examples/build-external-form-task.js
```

Dette skriver ut komplett FHIR R4 JSON til terminalen uten å kontakte Helsenorge. Det bruker samme mapper og validator som appen. Testpersonen er en ubrukelig plassholder, og startdomenet er med vilje ugyldig. Ikke send den utskrevne Task-en slik den er.

**C#:** [Firely-eksempelet](examples/ExternalFormTaskExample.cs) viser tilsvarende mapping med `Hl7.Fhir.R4` 6.8.0 og .NET 10, som i søsterrepoet. Det serialiserer til FHIR JSON, men sender eller validerer ikke ressursen. Før innsending må eget system kontrollere data, miljø, frist, startadresse og Helsenorge-profilen. Eksempelet bygger ikke opp startadressen; løsningen må generere den selv fra avtalt adresse og en ugjennomsiktig referanse. Ikke legg personnummer, helsedata eller token i lenken.

Den avgjørende forskjellen fra informasjonsoppgaven er:

```json
{
  "focus": { "type": "Questionnaire" },
  "instantiatesUri": "https://skjema.example.invalid/start?ref=demo-73"
}
```

Det er et utdrag, ikke en komplett Task. Ikke legg til `focus.identifier`, en Questionnaire eller en referanse til Skjemakatalogen for denne varianten. Startadressen er heller ikke OIDC-klientens `redirect_uri`. Se [FHIR Task i Helsenorge-wikien](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/742948883).

### Velg hvem som kan utføre oppgaven

Begge kodeeksemplene setter tjenesteområde 3 (Helsehjelp) og lar `KanUtforesAv` stå usatt. Da gjelder Helsenorges standardregler, som kan tillate foreldre og representanter med ordinær eller tildelt fullmakt. Hvis en oppgave bare skal kunne utføres av innbyggeren selv, legg til følgende `Coding` i `Task.meta.security` **ved siden av** tjenesteområdet:

```json
{ "system": "http://helsenorge.no/fhir/KanUtforesAv", "code": "1" }
```

Kode 1 begrenser **utførelse**, ikke **innsyn**. Oppgaven og en eventuell svarkopi kan fortsatt være synlige for en representant med rett til innsyn i det aktuelle tjenesteområdet. Utfylleren må håndheve den valgte regelen for oppgaven etter OIDC-innlogging; en gyldig representasjonskontekst alene gir ikke rett til å fylle ut. Se [Oppgaver og representasjon](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/3135111169/Oppgaver%2Bog%2Brepresentasjon%2B-%2Bhvem%2Bkan%2Bvise%2Bog%2Butf%2Bre). C#-eksempelet er ikke kompilert i dette repoets Node-baserte CI.

## 2. Send fra backend med HelseID Oppgave

Se [serverens innsending](../server/app.js) for validering, miljøvalg, kontroll av godkjent start-origin og leveringskontroll før den kaller `client.sendTask(task, correlationId, environment.id)`. [Transportkoden](../server/helseid.js) viser HelseID-token og DPoP-bevis for `POST /oppgave/v1/Task`. HelseID-tilgangen hører hjemme på serveren, ikke i nettleseren.

Lagre forretnings-ID før første innsending. Ved tidsavbrudd eller ukjent svar: avstem med Helsenorge før du prøver igjen. Ikke opprett en ny UUID bare fordi du mangler kvittering. For å prøve med registrert testoppsett, bruk appens innsending og [testplanen](testplan.md).

## 3. Ta imot sømløst uthopp hos utfylleren

Dette er **pseudokode for integrasjonspunktene**, ikke en kjørbar OIDC-klient. Bruk et OIDC-bibliotek med støtte for PAR og konfigurer det mot Helsenorges V3-discovery i valgt miljø. Startadresse og callback er to forskjellige endepunkter.

```text
GET /start?ref=…                  # Task.instantiatesUri
  avslutt eventuell tidligere lokal økt
  opprett en kortlevd, engangs nettlesertransaksjon for referanse, state, nonce og PKCE
  start en ny OIDC-forespørsel med PAR og PKCE S256
  send nettleseren videre til Helsenorge

POST /oidc/callback               # forhåndsregistrert redirect_uri, form_post
  la biblioteket validere transaksjonen og svaret og veksle koden inn
  valider ID-token (bl.a. signatur, issuer, audience, utløp og nonce)
  hent representert person og innlogget aktør fra validerte claims
  kontroller at aktøren kan utføre denne oppgaven for representert person
  opprett ny lokal økt; vis rett skjema direkte
```

Bruk aldri startreferansen som bevis for identitet eller tilgang. Nye uthopp skal bruke fersk autentisering slik at et personbytte på Helsenorge ikke gjenbruker gammel kontekst. Se [sømløst uthopp](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1420034058) og [PAR](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1348731115). PDF-kopien til Helsenorge kommer separat etter fullføring og har [egen flyt og tilgang](integrasjonsguide.md#pdf-retur-og-oppgavestatus).
