# Testplan for leverandør

Bruk et felles avtalt Test01- eller Test02-oppsett. Opprett en ny forretnings-UUID for hvert nytt scenario. Ved ukjent leveringsstatus: kontroller den eksisterende UUID-en før du prøver på nytt.

| Scenario | Forventet resultat |
| --- | --- |
| Lokal øving uten nøkler | Skjema, PDF og FHIR JSON virker. Ingen nettbasert innsending, ingen påstått kvittering. |
| Task med gyldig testmottaker, avsender og URL | Positiv API-respons og riktig oppgave i Helsenorge. Registrer HTTP-status, korrelasjons-ID og forretnings-ID, uten persondata. |
| Feil fokus / manglende HTTPS / feil start-origin | Lokal validering eller innsending sperres. Ingen utgående POST. |
| Sømløst OIDC-uthopp med eksisterende Helsenorge-sesjon | Start fra oppgaven i Helsenorge, ikke ved å lime inn URL-en. Leverandørens OIDC-flyt ender på den registrerte callbacken, og riktig eksternt skjema åpnes uten ny manuell innlogging. Helsenorges skjemautfyller skal ikke åpnes. Status er ikke «Utført» bare fordi lenken åpnes. Skjema-scope er ikke nødvendig for denne testen. |
| Representasjon tillatt | OIDC-konteksten samsvarer med oppgaven. Bevar forskjellen på innlogget og representert i UI og dokument. Kontroller også negativt tilfelle uten fullmakt i leverandørens testløsning. |
| Standard eller bare innbyggeren selv (`KanUtforesAv` kode 1) | Bruk en syntetisk voksen og en fullmektig med kjent tilgang til Helsehjelp. Opprett to oppgaver med samme tjenesteområde og ulike UUID-er. Med standardreglene: bekreft at fullmektigen med riktig tilgang kan utføre oppgaven. Med kode 1: bekreft at innbyggeren kan utføre, og at representanten ikke kan utføre, heller ikke ved å åpne utfyllerens startadresse direkte. Etter fullføring: noter innsyn i oppgaven og i PDF-svarkopien som to egne observasjoner. Kode 1 alene skal ikke brukes til å skjule noen av delene. |
| Bytte av representasjon mellom to uthopp | Byt person i Helsenorge mens leverandørens fane/økt fremdeles er åpen. Det nye uthoppet skal starte ny OIDC-flyt, vise ny representert person og aldri åpne skjemaet med den forrige personens tilgang. |
| Manuell utlogging og utløp ved inaktivitet hos utfyllaren | Køyr begge variantane i den registrerte utfyllaren. Den gamle lokale økta skal ikkje lenger gi tilgang til skjemaet. Stadfest kall til [`/revoke`](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1348731250/revoke) og registrer berre resultatet, ikkje tokenverdien. Helsenorge-økta skal ikkje avsluttast av utfyllaren. Kontroller dette medan Helsenorge-økta framleis er innanfor si eiga tidsgrense. |
| Formidle ferdig svar | Avtalt aktør mottar skjemasvaret fra leverandøren. Bekreft dette separat fra PDF. |
| PDF med samme Task-ID og person | Skjema API tar imot `DocumentReference`; kontroller «Utført» og riktig, lesbar PDF-kopi. |
| PDF med feil miljø/person/UUID eller manglende Skjema-tilgang | Appen eller test-API avviser. Ingen positiv status i klienten, og ingen kopi hos feil innbygger. |
| Nettbrudd, timeout, avvisning, gjentatt POST | Skill sikker avvisning fra ukjent levering. Etter timeout: avstem Task/PDF før nye kall. Kontroller at testklienten ikke gjentar POST automatisk utover eksplisitt DPoP nonce-utfordring. |
| Testmottaker ikke aktiv eller klient ikke koblet opp | Tolk OperationOutcome og korrelasjons-ID. Lokal validering og vellykket TTT-token er ikke det samme som godkjent levering. |

Lokal regresjon kan kjøres uten nøkler. Ingen reell ende-til-ende-kjøring er dokumentert her.
