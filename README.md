# Ekstern skjemaoppgave – testklient

Lokal testklient for leverandører som skal sende en Helsenorge-oppgave til en **ekstern skjemautfyller**. Bruk bare syntetiske testpersoner, testvirksomheter og skjema. Dette er et uavhengig eksempel, ikke en offisiell NHN-klient eller en produksjonsløsning.

## Hovudflyt: sømløst OIDC-uthopp

Helsenorge viser oppgåva, men **skjemaet blir opna og fylt ut hos leverandøren**, ikkje i Helsenorge sin skjemautfyllar. Når innbyggaren vel «Opne skjema», går nettlesaren til leverandøren si startadresse i `Task.instantiatesUri`. Leverandøren startar deretter OIDC-flyten mot Helsenorge, kontrollerer kven som er innlogga og kven oppgåva gjeld, og opnar rett skjema. [Helsenorge: sømløst uthopp](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1420034058).

HelseID **Oppgave** sender inn oppgåva, men loggar ikkje inn innbyggaren. Den separate **PDF-returen** over Skjema-API-et kjem først etter utfylling. Han er ikkje nødvendig for å starte eller teste OIDC-uthoppet. Testklienten opprettar oppgåva og viser kva du skal verifisere; OIDC-klienten og callbacken køyrer hos leverandøren, ikkje i denne appen.

## Kom i gang

Bruk Node.js 22.19+ (helst 24 LTS). Kjør kommandoene fra roten av repoet.

```sh
npm ci --ignore-scripts
npm run dev
```

Åpne **http://localhost:3010**. Ingen konto eller hemmeligheter trengs for å laste eksempelet, importere/validere en FHIR Task eller øve på utfylling og laste ned PDF/FHIR JSON. Eksempellenken peker med vilje til et ugyldig domene. For øving uten test-ID får PDF-ressursen den ubrukelige lokale markøren `00000000000`; den kan ikke sendes med denne klienten.

1. Velg **Bruk et eksempel**. Se `focus.type = Questionnaire` uten skjemakatalogreferanse, og `instantiatesUri` som leverandørens startadresse.
2. For test i Helsenorge: kopier `.env.example` til `.env`, sett godkjent HTTPS-origin per miljø, konfigurer HelseID **Oppgave** og bruk en aktiv syntetisk testperson. **Tilkobling** støtter Test-token-tjenesten, men et token alene gir ikke tilgang.
3. Send Task til Test01 eller Test02. Velg **Sømløst uthopp** i appen og følg kontrollpunktene i det samme Helsenorge-miljøet. Bekreft at innbyggeren kommer direkte til riktig skjema hos leverandøren uten ny manuell innlogging, og at eventuell representasjon stemmer.
4. **Separat øving med PDF-kopi:** Bruk **Utfylling og PDF** for å generere og laste ned PDF og FHIR JSON. For å teste arkivkopien isolert kan du konfigurere egen **Skjema**-tilgang i `.env`. Ikke send både fra appen og fra leverandørens løsning for samme oppgave. Kontroller PDF og status i Helsenorge; HTTP-svar alene er ikke nok.

Endre `.env` bare lokalt og start serveren på nytt. For å kjøre et bygget grensesnitt:

```sh
npm run build
npm start
```

- [Eksempelkode for leverandører](docs/eksempelkode.md): kjørbar Node.js-mapping, C# med Firely og pseudokode for leverandørens OIDC-uthopp.
- [Integrasjonsguide](docs/integrasjonsguide.md): Task, uthopp, to separate returer, HelseID, felt og åpne punkter.
- [Testplan](docs/testplan.md): forventede resultater, representasjon, feil, duplikater og verifisering i Helsenorge.
- [Sikkerhet](SECURITY.md): testdata, lokale nøkler og begrensninger.

## Sjekker og opphav

`npm test`, `npm run build` og `npm run test:ui` (Chromium, installeres med `npx playwright install chromium`). Automatiske tester bruker lokale testobjekter og simulerte API-svar; de logger ikke inn i Helsenorge.

React/Node-grunnlaget og lisensen er videreført fra [helgaarm/informasjons-oppgave-testklient](https://github.com/helgaarm/informasjons-oppgave-testklient/tree/034c20f), med egne endringer for ekstern skjemaoppgave. Én Node-utgave; .NET-varianten fra referanserepoet er ikke med. [MIT](LICENSE).
