# Integrasjonsguide: ekstern skjemaoppgave

Innbyggeren åpner oppgaven på Helsenorge og fyller ut skjemaet hos leverandøren etter et sømløst OIDC-uthopp. Leverandøren sender skjemasvaret til avtalt helseaktør og en lesbar PDF-kopi til innbyggeren på Helsenorge.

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

Vil du bruke koden i eget system? Se [eksempelkode for leverandører](eksempelkode.md).

Send én FHIR Task med `POST /oppgave/v1/Task` og `Content-Type: application/fhir+json`. Lagre avsenderens `Task.identifier` for å knytte PDF-kopien til oppgaven. Lagre også ressurs-ID-en Helsenorge returnerer ved opprettelse, slik at avsenderen kan oppdatere oppgaven. [Oppgave API](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/2109734913) · [FHIR REST-operasjoner](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1254654012)

| Felt | I denne flyten |
| --- | --- |
| `Task.identifier` | Stabil forretnings-UUID med `urn:ietf:rfc:3986` som system og `urn:uuid:` foran UUID-en. |
| `Task.status` og `Task.intent` | Sett status til `ready`. Med `proposal` kan innbyggeren slå av påminnelser. Bruk `plan` bare når oppgaven er direkte knyttet til ytelse av helsehjelp. Da kan påminnelsene ikke slås av. |
| `Task.code.text` | Obligatorisk tittel i innbyggerens oppgaveoversikt, maks 250 tegn. |
| `Task.description` | Obligatorisk beskrivelse som vises til innbyggeren, maks 2000 tegn. Avsenderen kan bruke en fast tekst tilpasset skjemaet, for eksempel «Fyll ut skjemaet før timen din. Ortopedisk poliklinikk bruker svarene til å forberede konsultasjonen.» |
| `Task.focus` | Send `{ "type": "Questionnaire" }` som hele `focus`. |
| `Task.basedOn` | Valgfritt. Gjelder skjemaet flere timeavtaler som er kjent på Helsenorge, kan du legge inn én referanse av typen `Appointment` per time. Se [eksempel med to timeavtaler](eksempelkode.md#knytt-skjemaet-til-to-timeavtaler). |
| `Task.instantiatesUri` | Leverandørens avtalte HTTPS-startadresse per miljø. Bruk en ugjennomsiktig referanse. Den er ikke en autentiseringsfaktor. |
| `Task.owner` | Den syntetiske innbyggeren som oppgaven gjelder, også når en representant utfører den. |
| `Task.requester / contained` | Avsenderen refererer til en innebygd Organization. Bruk riktig testvirksomhet og kontaktinfo. |
| `Task.meta.security` | Avklar tjenesteområde, sensitiv avsender og hvem som kan utføre. Ikke bruk kodene som erstatning for autorisasjon i utfylleren. |
| `Task.restriction.period.end` | Ordinær svarfrist. Velg en fremtidig kalenderdato. Helsenorge bruker datoen i fristberegningen. Hvis skjemaet skal kunne besvares lenger, angi siste gyldige dato med utvidelsen `hn-task-deadline` på `Task.restriction` og forklar dette i beskrivelsen. |

Feltreglene står under «Ressursens profil (Task)». Ved opprettelse angir feilkodetabellen `002108` for manglende beskrivelse og `002110` for manglende tittel. `001012` er en generell feil for manglende eller for lang verdi. Testklienten sjekker begge lengdegrensene før sending. [FHIR Task – Oppgave](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/742948883) · [Feilsituasjoner og feilkoder](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1979777036)

## Endre frist eller kansellere ved avlyst time

Fra avsendersystemet brukes FHIRPath Patch med `PATCH /oppgave/v1/Task/{id}`, der `{id}` er Helsenorges ressurs-ID. Testklienten oppretter oppgaven. Bruk leverandørens egen integrasjon for å prøve endringer. Frist og status kan endres mens oppgaven er gyldig og har status `ready` eller `in-progress`. [Oppdatere oppgave via FHIR Patch](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1799520257)

- **Endret svarfrist.** En frist om 14 dager kan for eksempel forkortes til om 7 dager. Den nye datoen må være minst én kalenderdag frem i tid (`002136`). Har oppgaven allerede `hn-task-deadline`, må oppdateringen av `Task.restriction` inneholde både den nye svarfristen og gyldighetsdatoen, også når gyldighetsdatoen beholdes.
- **Lik svarfrist og gyldighetsdato.** Feilkodetabellen for `002142` og `002145` tillater samme dato. PATCH-veiledningen angir at gyldighetsdatoen må være senere. Inntil NHN har avklart grensen, bruk en senere dato når det skal være mulig å svare etter fristen. [PATCH-regler](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1799520257) · [Feilkodetabell](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1979777036)
- **Avlyst time.** Hvis skjemaet ikke lenger trengs, kan klinikkens system sende en PATCH som setter `Task.status` til `cancelled`. Kallet bruker godkjent HelseID-tilgang i systemkontekst og kan kjøres uten innlogget helsepersonell. Avsendersystemet må utløse kallet når timen avlyses. Send gjerne `Task.statusReason` i samme oppdatering slik at innbyggeren ser hvorfor oppgaven ble kansellert. [PATCH-eksempel med kanselleringsgrunn](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1679360035)

## Uthopp, identitet og representasjon

Skill mellom to URL-er: **startadressa** i `Task.instantiatesUri` blir opna frå Helsenorge. **Callbacken** (`redirect_uri`) er endepunktet Helsenorge returnerer til etter autorisasjonen. Callbacken må vere registrert på OIDC-klienten for riktig testmiljø. Å tillate ein start-origin i denne appen registrerer ingen callback. [Oppkoblingskrav for OIDC-klient](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/3053846551).

1. Velg [V3 discovery for avtalt miljø](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1552384092). Bruk issuer og endepunkta derfrå; ikkje bygg alle adresser på same versjon eller vertsnamn.
2. Ved kvart nytt uthopp avsluttar utfyllaren eventuell gammal lokal økt og startar ny autentisering mot Helsenorge med **PAR og Authorization Code**. Dette er ikkje det same som at innbyggaren må logge inn manuelt på nytt. For nye klientar er PAR påkravd; for webklient beskriv wikien `response_mode=form_post`, PKCE `S256`, `state`, `nonce` og klientassertion for konfidensiell klient. [PAR-kontrakten](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1348731115).
3. Callbacken validerer svar og ID-token før leverandøren opprettar si eiga økt, og kontrollerer at den representerte personen kan utføre akkurat denne oppgåva. `pid` gjeld personen skjemaet gjeld, `act_pid` er den innlogga, og `act_type` viser representasjonsforholdet. Ikkje bruk lenkeparametre som bevis for identitet eller fullmakt. Ved bytte av person i Helsenorge må eit nytt uthopp gi ny kontekst, ikkje gjenbruke gammal økt. [ID-token](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1348731189) · [Sømløst uthopp](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1420034058).

Vis kven som fyller ut, og kven skjemaet gjeld. Ved manuell utlogging eller utløp på grunn av inaktivitet avsluttar leverandøren si eiga økt og kallar Helsenorge sitt [`/revoke`-endepunkt](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1348731250/revoke). Send refresh-tokenet om det vart utferda, elles access-tokenet. Dette loggar ikkje innbyggaren ut av Helsenorge. Utlogging frå Helsenorge avsluttar heller ikkje automatisk økta hos leverandøren.

Testklienten viser startadressa og kontrollpunkta. Den køyrer ikkje OIDC eller callback. Kjør den faktiske utfyllaren med avtalt OIDC-klient og callback. Du treng ikkje Skjema-scope for sjølve uthoppstesten.

## PDF-retur og oppgavestatus

Oppgave-API-et dokumenterer ingen GET, søk eller abonnement som gir avsender beskjed når en oppgave leses, påbegynnes eller utløper. Leverandøren kan registrere når utfyllingen starter i eget system. Ved avvist REST-kall kommer feilen i HTTP-svaret. For PATCH betyr `002139` at gyldigheten er utløpt, og `002140` at gjeldende status hindrer endringen. «Avvist» beskriver da kallet. `rejected` er ikke en støttet oppgavestatus på Helsenorge. [Oppgave API](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/2109734913) · [Feilkoder for PATCH](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1979777036) · [Task-statuser](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/742948883)

Et svar som leverandøren allerede har sendt til helseaktøren, kan komme frem etter at oppgaven er kansellert eller gyldigheten er utløpt. Mottakerens håndtering bør ta hensyn til både når svaret ble sendt og når det kom frem.

Leverandøren leverer det egentlige skjemasvaret til avtalt mottaker. Send **innbyggers lesbare kopi** separat som en endelig FHIR DocumentReference. Bruk `status: current`, `docStatus: final`, `subject` som oppgavens innbygger, `author` som utfyller, og `content[].attachment` med `application/pdf` og base64-data. `context.related[]` refererer til Task ved dens forretningsidentifikator, **ikke** serverens ressurs-ID. PDF-en i denne klienten inneholder bare et kontrollert syntetisk svar; når representasjon øves, skiller den mellom innbygger og representant i FHIR-data og merker rollen i PDF. Leverandørens egen løsning må vise hvem som har fylt ut det virkelige skjemaet i tråd med avtalt krav.

Bruk `POST /skjema/v1/DocumentReference` med systemkontekst og godkjent **Skjema**-tilgang. Endelig dokumentinnsending er flyten klienten tester for oppgavestatus og arkivkopi. Klienten sender **ikke** separat completion-PATCH; bekreft i test at oppgaven faktisk blir «Utført» og PDF-kopien ligger på riktig innbygger. Å åpne lenken er ikke fullføring. Se [ekstern skjemautfyller](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1758822429), [FHIR dokumentstruktur](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1008369665) og [bruksscenario 3](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1255342182).

## To API-tilganger

- **Oppgave.** Avsendersystemet bruker HelseID med Oppgave-scope og DPoP. Tilkoblingstesten verifiserer at klienten kan hente token. Selve innsendingen prøves med en syntetisk oppgave.
- **PDF:** Sett nøyaktig godkjent Skjema-scope i `HELSEID_SKJEMA_SCOPE`. Registrert testklient er standard. Nøkkel og klient kan kun gjenbrukes hvis samme klient faktisk er godkjent for begge. Bruk egne `HELSEID_SKJEMA_*`-verdier ved separat klient. TTT for PDF er kun en eksplisitt `.env`-mulighet, med egne tokenbevis. Den leser ikke GUI-lagret nøkkel og er ikke dokumentasjon på at Helsenorge har godkjent tilgangen.
- **Innbyggeruthopp:** Egen OIDC-klient, separat fra HelseID System-til-system. Den trengs for den virkelige utfylleren, ikke for det lokale øvingsskjemaet.

## Avgrensninger

Testklienten bruker syntetiske data. Prøv innbyggerinnlogging, levering til helseaktøren og PDF-retur med leverandørens utfyller og godkjent testoppsett. Leverandøren må håndtere autorisasjon og sikre at en gjentatt innsending ikke gir duplikater. [Testmiljøer og endepunkter](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1552384092)
