using System;
using System.Globalization;
using Hl7.Fhir.Model;
using Hl7.Fhir.Serialization;
using FhirTask = Hl7.Fhir.Model.Task;

public static class ExternalFormTaskExample
{
    // approvedStartOrigin skal komme fra konfigurasjon for valgt testmiljø.
    public static string BuildJson(
        Guid businessId, string syntheticPatientId, string senderName,
        Uri startUri, Uri approvedStartOrigin, DateOnly dueDate)
    {
        if (businessId == Guid.Empty)
            throw new ArgumentException("Bruk den lagrede forretnings-ID-en.");
        if (!startUri.IsAbsoluteUri || startUri.Scheme != Uri.UriSchemeHttps ||
            startUri.UserInfo.Length != 0 || startUri.Fragment.Length != 0 ||
            !startUri.GetLeftPart(UriPartial.Authority).Equals(
                approvedStartOrigin.GetLeftPart(UriPartial.Authority), StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("Bruk godkjent HTTPS-startadresse for miljøet.");

        var task = new FhirTask
        {
            Identifier = [new Identifier("urn:ietf:rfc:3986", $"urn:uuid:{businessId:D}")],
            Status = FhirTask.TaskStatus.Ready,
            Intent = FhirTask.TaskIntent.Proposal,
            Meta = new Meta
            {
                Security = [new Coding("urn:oid:2.16.578.1.12.4.1.1.7618", "3")]
            },
            Code = new CodeableConcept { Text = "Fyll ut testskjema før avtalen" },
            Description = "Åpne det syntetiske skjemaet hos testleverandøren.",
            Focus = new ResourceReference { Type = "Questionnaire" },
            InstantiatesUri = startUri.AbsoluteUri,
            Owner = new ResourceReference
            {
                Type = "Patient",
                Identifier = new Identifier("urn:oid:2.16.578.1.12.4.1.4.1", syntheticPatientId)
            },
            Requester = new ResourceReference { Reference = "#sender", Type = "Organization" },
            Contained = [new Organization { Id = "sender", Name = senderName }],
            Restriction = new FhirTask.RestrictionComponent
            {
                Period = new Period { End = dueDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) }
            }
        };
        return new FhirJsonSerializer().SerializeToString(task);
    }
}
