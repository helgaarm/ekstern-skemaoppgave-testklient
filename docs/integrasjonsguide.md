# Integrasjonsguide: ekstern skjemaoppgave

Dette er bruksscenariet der **leverandøren eier utfylling og formidling til helseaktøren**, og Helsenorge viser oppgaven og kopien til innbygger. Det er ikke en generisk ekstern Task. Helsenorge sin egen skjemautfyller og Skjemakatalog brukes ikke i denne flyten. Oppgaven gir innbygger en inngang til leverandørens skjema via sømløst OIDC-uthopp; Helsenorge distribuerer ikke leverandørens proprietære skjemasvar. PDF-kopien er en separat retur etter fullføring.

```mermaid
sequenceDiagram
    participant Aktor as Helseaktør / testklient
    participant HN as Helsenorge
    participant U as Innbygger / representant
    participant L as Ekstern skjemautfyller
    Aktor->>HN: POST /oppgave/v1/Task (HelseID Oppgave)
    U->>HN: Velger «Opne skjema»
    HN-->>U: Nettlesaren navigerer til instantiatesUri
    U->>L: Opner startadressa til leverandøren
    L->>HN: Leverandørens OIDC-klient startar autorisasjon
    HN-->>L: Callback via nettlesaren; leverandøren validerer token
    L-->>U: Viser rett skjema for rett person
    U->>L: Fyller ut og bekrefter innsending
    L->>Aktor: Formidler svaret i avtalt leverandørflyt
    L->>HN: POST /skjema/v1/DocumentReference (HelseID Skjema)
    U->>HN: Kontrollerer oppgavestatus og arkivkopi
```

## Oppgave

Bruk JSON med `Content-Type: application/fhir+json`. Se [FHIR Task – Oppgave](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/742948883) og [Oppgave API](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/2109734913).

| Felt | I denne flyten |
| --- | --- |
| `Task.identifier` | Stabil forretnings-UUID med `urn:ietf:rfc:3986` og `urn:uuid:`-verdi. Ikke forveksle med ressurs-ID fra serveren. |
| `Task.status / intent` | `ready` ved opprettelse, vanligvis `proposal`. Bruk `plan` bare når grunnlaget passer. |
| `Task.focus` | `{ "type": "Questionnaire" }`. Ikke send `focus.identifier`, katalogreferanse eller en Questionnaire i Bundle for dette scenariet. |
| `Task.instantiatesUri` | Leverandørens avtalte HTTPS-startadresse per miljø. Bruk en ugjennomsiktig referanse. Den er ikke en autentiseringsfaktor. |
| `Task.owner` | Den syntetiske innbyggeren som oppgaven gjelder, også når en representant utfører den. |
| `Task.requester / contained` | Avsenderen refererer til en innebygd Organization. Bruk riktig testvirksomhet og kontaktinfo. |
| `Task.meta.security` | Avklar tjenesteområde, sensitiv avsender og hvem som kan utføre. Ikke bruk kodene som erstatning for autorisasjon i utfylleren. |
| `Task.restriction.period.end` | Svarfrist i fremtiden. Helsenorge dokumenterer dato som grunnlag for fristlogikken. |

## Uthopp, identitet og representasjon

Avtal startadresse, OIDC-klient, callback/redirect URI og miljø med NHN. Utfylleren starter autorisasjonsflyten mot [Helsenorge-innlogging](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/3255500802), validerer sesjon og identitet og finner deretter oppgaven. For ny klient: avklar PAR, Authorization Code, PKCE, state og nonce mot den aktuelle veiledningen, ikke bare mot et generisk OIDC-eksempel. Bind oppgave, innlogget og representert person på serveren. Bruk ikke lenkeparametre som bevis for innbygger eller fullmakt. Vis hvem som fyller ut og hvem skjemaet gjelder. Leverandørens lokale utlogging skal ikke logge brukeren ut av Helsenorge. Appens visning «Sømløst uthopp» viser startadressen og kontrollpunktene, men starter ikke OIDC eller emulerer en innlogging. Kjør den faktiske utfylleren med avtalt OIDC-klient og callback. Du trenger ikke Skjema-scope for selve uthoppstesten.

## PDF-retur og oppgavestatus

Leverandøren leverer det egentlige skjemasvaret til avtalt mottaker. Send **innbyggers lesbare kopi** separat som en endelig FHIR DocumentReference. Bruk `status: current`, `docStatus: final`, `subject` som oppgavens innbygger, `author` som utfyller, og `content[].attachment` med `application/pdf` og base64-data. `context.related[]` refererer til Task ved dens forretningsidentifikator, **ikke** serverens ressurs-ID. PDF-en i denne klienten inneholder bare et kontrollert syntetisk svar; når representasjon øves, skiller den mellom innbygger og representant i FHIR-data og merker rollen i PDF. Leverandørens egen løsning må vise hvem som har fylt ut det virkelige skjemaet i tråd med avtalt krav.

Bruk `POST /skjema/v1/DocumentReference` med systemkontekst og godkjent **Skjema**-tilgang. Endelig dokumentinnsending er flyten klienten tester for oppgavestatus og arkivkopi. Klienten sender **ikke** separat completion-PATCH; bekreft i test at oppgaven faktisk blir «Utført» og PDF-kopien ligger på riktig innbygger. Å åpne lenken er ikke fullføring. Se [ekstern skjemautfyller](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1758822429), [FHIR dokumentstruktur](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1008369665) og [bruksscenario 3](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1255342182).

## To API-tilganger

- **Task:** Oppgave-scope som i søsterklienten. S2S, HelseID test, DPoP. Tilkoblingstesten verifiserer tokenuthenting, ikke aksept fra Oppgave API.
- **PDF:** Sett nøyaktig godkjent Skjema-scope i `HELSEID_SKJEMA_SCOPE`. Registrert testklient er standard. Nøkkel og klient kan kun gjenbrukes hvis samme klient faktisk er godkjent for begge. Bruk egne `HELSEID_SKJEMA_*`-verdier ved separat klient. TTT for PDF er kun en eksplisitt `.env`-mulighet, med egne tokenbevis. Den leser ikke GUI-lagret nøkkel og er ikke dokumentasjon på at Helsenorge har godkjent tilgangen.
- **Innbyggeruthopp:** Egen OIDC-klient, separat fra HelseID System-til-system. Den trengs for den virkelige utfylleren, ikke for det lokale øvingsskjemaet.

## Avgrensninger

Ingen AMQP-kobling, mellomlagring i Helsenorge, proprietær responsdistribusjon via Helsenorge, ekte leverandørmottak, innbyggerinnlogging i lokal app eller produksjonsoppsett. Leverandøren må implementere varig idempotens, autorisasjon og sikkerhet i sin løsning. Testendepunkter og autorisasjon, registrerte launch/callback-adresser og respons etter fullføring må prøves med godkjent testoppsett. [Testmiljøer og endepunkter](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1552384092).
