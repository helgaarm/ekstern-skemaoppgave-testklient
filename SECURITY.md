# Sikker bruk

- Bare **Test01/Test02** og syntetiske testpersoner. Denne klienten skal ikke publiseres som nettjeneste, brukes med reelle pasientdata eller kobles til produksjon. Tjeneren binder til loopback. Den har ingen operatørinnlogging.
- Legg hemmeligheter i lokal `.env` og private nøkler i `secrets/` med tilgang bare for operatøren. Disse mappene/feltene skal ikke legges i Git. Ikke del token, PDF-, FHIR- eller loggfil før du har kontrollert innholdet.
- Operatøren bekrefter testdata; en sifferkontroll kan **ikke** avgjøre om noen er syntetisk. Bruk [NHNs syntetiske testpopulasjon](https://utviklerportal.nhn.no/informasjonstjenester/syntpop/brukerdokumentasjon/veiledninger) og kontroller aktiv status i valgt miljø.
- API-mål er faste. Nettadressen i Task er ikke et serverkall fra appen; den skal være godkjent for leverandørens testløsning. Ikke legg personidentifikator, token, andre hemmeligheter eller skjemasvar i startlenken.
- Øktsperren hindrer gjentatte POST-er etter positivt svar eller ukjent levering i samme økt. Den er ikke varig idempotens. Kontroller Helsenorge før ny innsending, særlig etter omstart, tidsavbrudd eller bortfall av nettleserøkten.

## Rapporter en sårbarhet

Send en [privat sårbarhetsrapport til vedlikeholderen](https://github.com/helgaarm/ekstern-skemaoppgave-testklient/security/advisories/new). Oppgi berørt versjon eller commit og beskriv konsekvensen. Bruk syntetiske data og utelat nøkler, token og personopplysninger fra rapporten.
