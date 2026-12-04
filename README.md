# Ekstern skjemaoppgave – testklient

Lokal testklient for leverandører som skal sende en Helsenorge-oppgave til en **ekstern skjemautfyller**. Bruk bare syntetiske testpersoner, testvirksomheter og skjema. Dette er et uavhengig eksempel, ikke en offisiell NHN-klient eller en produksjonsløsning.

## Kom i gang

Bruk Node.js 22.19+ (helst 24 LTS). Kjør kommandoene fra roten av repoet.

```sh
npm ci --ignore-scripts
npm run dev
```

Åpne **http://localhost:3010**. Ingen konto eller hemmeligheter trengs for å laste eksempelet, importere/validere en FHIR Task eller øve på utfylling og laste ned PDF/FHIR JSON. Eksempellenken peker med vilje til et ugyldig domene. For øving uten test-ID får PDF-ressursen den ubrukelige lokale markøren `00000000000`; den kan ikke sendes med denne klienten.

1. Velg **Bruk et eksempel**. Se `focus.type = Questionnaire` uten skjemakatalogreferanse. `instantiatesUri` peker til leverandørens startside.
2. Velg **Utfylling og PDF**. Velg et testsvar, klikk **Lag PDF og FHIR JSON**, og åpne nedlastet PDF. JSON-filen inneholder PDF og samme forretnings-ID som oppgaven.
3. For innsending: kopier `.env.example` til `.env`, sett godkjent HTTPS-origin per testmiljø, og konfigurer HelseID test for Oppgave. Registrer godkjent testvirksomhet og bruk en aktiv syntetisk testperson. **Tilkobling** støtter også Test-token-tjenesten; et token alene gir ikke tilgang.
4. Send Task til Test01 eller Test02. Bekreft visning og uthopp i valgt Helsenorge-testmiljø. Helsenorge-innlogging og selve leverandørens skjema kjører i leverandørens godkjente testløsning, ikke i denne klienten.
5. For å teste PDF-returen isolert kan du konfigurere **Skjema** som separat systemtilgang i `.env`, velge **Utfylling og PDF** og sende testkopien for oppgaven du nettopp sendte. Ikke send både fra appen og fra leverandørens løsning for samme testoppgave. Bekreft PDF og status i Helsenorge. HTTP-svar alene er ikke nok.

Endre `.env` bare lokalt og start serveren på nytt. For å kjøre et bygget grensesnitt:

```sh
npm run build
npm start
```

- [Integrasjonsguide](docs/integrasjonsguide.md): Task, uthopp, to separate returer, HelseID, felt og åpne punkter.
- [Testplan](docs/testplan.md): forventede resultater, representasjon, feil, duplikater og verifisering i Helsenorge.
- [Sikkerhet](SECURITY.md): testdata, lokale nøkler og begrensninger.

## Sjekker og opphav

`npm test`, `npm run build` og `npm run test:ui` (Chromium, installeres med `npx playwright install chromium`). Automatiske tester bruker lokale testobjekter og simulerte API-svar; de logger ikke inn i Helsenorge.

React/Node-grunnlaget og lisensen er videreført fra [helgaarm/informasjons-oppgave-testklient](https://github.com/helgaarm/informasjons-oppgave-testklient/tree/034c20f), med egne endringer for ekstern skjemaoppgave. Én Node-utgave; .NET-varianten fra referanserepoet er ikke med. [MIT](LICENSE).
