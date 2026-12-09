using System.Net;
using System.Text;

namespace OPDHub.Api.Services;

public class EmailTemplateService
{
    private const string DefaultPortalUrl = "https://opdhub.in";
    private const string SupportEmail = "hello@opdhub.in";
    private readonly string _portalBaseUrl;

    private sealed record AccentTheme(
        string Primary,
        string SoftBg,
        string SoftBorder,
        string Text);

    private static class Accent
    {
        public static readonly AccentTheme Obsidian = new("#0f172a", "#f8fafc", "#cbd5e1", "#0f172a");
        public static readonly AccentTheme Blue     = new("#1e40af", "#eff6ff", "#bfdbfe", "#1e40af");
        public static readonly AccentTheme Green    = new("#15803d", "#f0fdf4", "#bbf7d0", "#166534");
        public static readonly AccentTheme Red      = new("#dc2626", "#fef2f2", "#fecaca", "#dc2626");
        public static readonly AccentTheme Slate    = new("#475569", "#f8fafc", "#e2e8f0", "#475569");
    }

    private static readonly AccentTheme BrandAccent = Accent.Obsidian;

    private const string SurfaceWhite = "#ffffff";
    private const string SurfaceTableHead = "#f8fafc";
    private const string BorderDefault = "#e2e8f0";
    private const string BorderSubtle = "#f1f5f9";
    private const string TextPrimary = "#0f172a";
    private const string TextBody = "#334155";
    private const string TextCalloutBody = "#1f2937";
    private const string TextTableHead = "#475569";
    private const string TextMuted = "#64748b";
    private const string TextFootnote = "#444444";

    public EmailTemplateService(IConfiguration? config = null)
    {
        var configured = config?["PortalSettings:BaseUrl"];
        _portalBaseUrl = string.IsNullOrWhiteSpace(configured)
            ? DefaultPortalUrl
            : configured.TrimEnd('/');
    }

    public string BuildWelcomeTrialEmail(string fullName, string clinicName, DateTime trialEndsAt)
    {
        var eName = Encode(fullName);
        var eClinic = Encode(clinicName);
        var eDate = Encode(trialEndsAt.ToString("dd MMM yyyy"));

        var table = BuildTable(
            ("Clinic", $"<strong>{eClinic}</strong>"),
            ("Staff Access", "Multi-staff (2 active seats included)"),
            ("Trial Ends On", $"<strong>{eDate}</strong>")
        );

        var body = $"""
            {BuildStatusBadge("14-Day Free Trial Active", Accent.Green)}
            <p style="margin: 0 0 12px 0;">Hello <strong>{eName}</strong>,</p>
            <p style="margin: 0 0 16px 0;">
                Welcome to <strong>OPDHub</strong>! Your clinic workspace for <strong>{eClinic}</strong> is ready and your 14-day free trial is now active.
            </p>
            {table}
            <p style="margin: 0 0 4px 0;">
                You can add your receptionist account from <strong>Settings</strong> and start managing your live OPD queue immediately.
            </p>
            {BuildButton(_portalBaseUrl, "Open OPDHub Workspace", Accent.Blue)}
            """;

        return WrapLayout(
            "Welcome to OPDHub — Trial Activated",
            body,
            OpdHubSignature(),
            OpdHubFooter(),
            kicker: "OPDHub · Clinic Onboarding");
    }

    public string BuildRenewalReminderEmail(string fullName, string clinicName, int daysLeft, string currentStatus)
    {
        var eName = Encode(fullName);
        var eClinic = Encode(clinicName);
        var humanStatus = currentStatus.Trim().ToLowerInvariant() switch
        {
            "trialing" or "trial" => "Free Trial",
            "active" => "Active Subscription",
            var other when !string.IsNullOrWhiteSpace(other) =>
                char.ToUpperInvariant(other[0]) + other[1..],
            _ => "Free Trial"
        };
        var eStatus = Encode(humanStatus);
        var billingUrl = $"{_portalBaseUrl}/billing";
        var accent = daysLeft <= 3 ? Accent.Red : Accent.Blue;

        var callout = BuildCallout(
            "Early Renewal Discount",
            "Renew before expiry to save 5%–8% on monthly renewals—or 20% on the annual plan—without losing remaining days.",
            accent);

        var body = $"""
            {BuildStatusBadge($"{daysLeft} Day(s) Remaining", accent)}
            <p style="margin: 0 0 12px 0;">Hello <strong>{eName}</strong>,</p>
            <p style="margin: 0 0 14px 0;">
                Your <strong>{eStatus}</strong> plan for <strong>{eClinic}</strong> expires in <strong>{daysLeft} day(s)</strong>.
            </p>
            {callout}
            {BuildButton(billingUrl, "Renew Subscription", accent)}
            """;

        return WrapLayout(
            $"Renewal Reminder — {daysLeft} Day(s) Left",
            body,
            OpdHubSignature(),
            OpdHubFooter(),
            kicker: "OPDHub · Billing Reminder");
    }

    public string BuildSubscriptionExpiredEmail(string fullName, string clinicName, DateTime expiredAt)
    {
        var eName = Encode(fullName);
        var eClinic = Encode(clinicName);
        var eDate = Encode(expiredAt.ToString("dd MMM yyyy"));
        var billingUrl = $"{_portalBaseUrl}/billing";

        var callout = BuildCallout(
            "30-Day Data Retention",
            "Your clinic data is retained for 30 days after expiry. During this window, you can renew to resume OPD operations or download your patients and bills to Excel from the Subscription page. After 30 days without renewal, inactive workspace data is permanently deleted.",
            Accent.Red);

        var body = $"""
            {BuildStatusBadge("Subscription Expired", Accent.Red)}
            <p style="margin: 0 0 12px 0;">Hello <strong>{eName}</strong>,</p>
            <p style="margin: 0 0 14px 0;">
                Your plan for <strong>{eClinic}</strong> expired on <strong>{eDate}</strong>.
            </p>
            {callout}
            {BuildButton(billingUrl, "Renew Now", Accent.Red)}
            """;

        return WrapLayout(
            "Your OPDHub Plan Has Expired",
            body,
            OpdHubSignature(),
            OpdHubFooter(),
            kicker: "OPDHub · Billing Notice");
    }

    private static IEnumerable<(string Label, string Value)> BuildGstRows(string billingState, decimal gstAmount)
    {
        if (billingState.Trim().Equals("Gujarat", StringComparison.OrdinalIgnoreCase))
        {
            decimal cgst = Math.Round(gstAmount / 2m, 2);
            decimal sgst = gstAmount - cgst;
            return
            [
                ("CGST (9%)", $"INR {cgst:F2}"),
                ("SGST (9%)", $"INR {sgst:F2}")
            ];
        }
        return [("IGST (18%)", $"INR {gstAmount:F2}")];
    }

    public string BuildPaymentReceiptEmail(
        string fullName,
        string clinicName,
        decimal subtotalAmount,
        decimal gstAmount,
        decimal finalAmount,
        int discountPercent,
        string billingState,
        string? customerGstin,
        DateTime activeUntil,
        string orderId,
        string? razorpayPaymentId = null,
        string? billingName = null,
        string? billingAddress = null)
    {
        var eName = Encode(fullName);
        var eClinic = Encode(clinicName);
        var eBilling = Encode(string.IsNullOrWhiteSpace(billingName) ? clinicName : billingName);
        var eAddress = string.IsNullOrWhiteSpace(billingAddress) ? null : Encode(billingAddress);
        var eState = Encode(string.IsNullOrWhiteSpace(billingState) ? "N/A" : billingState);
        var eGstin = Encode(string.IsNullOrWhiteSpace(customerGstin) ? "Unregistered (B2C)" : customerGstin);
        var eDate = Encode(activeUntil.ToString("dd MMM yyyy"));
        var billingUrl = $"{_portalBaseUrl}/billing";

        var rows = new List<(string Label, string Value)>
        {
            ("Clinic", $"<strong>{eClinic}</strong>"),
            ("Billed To", $"<strong>{eBilling}</strong>"),
        };
        if (eAddress != null) rows.Add(("Billing Address", eAddress));
        rows.Add(("SAC Code", "998314"));
        rows.Add(("Subtotal (Taxable Value)", $"INR {subtotalAmount:F2}"));
        rows.AddRange(BuildGstRows(billingState, gstAmount));
        rows.Add(("Total Paid", $"<strong>INR {finalAmount:F2}</strong>"));
        rows.Add(("Discount Applied", $"{discountPercent}%"));
        rows.Add(("Place of Supply (State)", eState));
        rows.Add(("GSTIN", eGstin));
        rows.Add(("Active Until", $"<strong>{eDate}</strong>"));
        if (!string.IsNullOrWhiteSpace(razorpayPaymentId))
            rows.Add(("Payment ID", HighlightId(Encode(razorpayPaymentId))));
        rows.Add(("Order Reference", HighlightId(Encode(orderId))));

        var table = BuildTable(rows.ToArray());

        var invoiceCallout = BuildCallout(
            "Official GST Tax Invoice",
            "Your sequential GST Tax Invoice from <strong>Proficed</strong> (GSTIN: <code>24AQYPG5679D1ZD</code>) will be emailed to you within 24 hours.",
            Accent.Blue);

        var body = $"""
            {BuildStatusBadge("Payment Confirmed", Accent.Green)}
            <p style="margin: 0 0 12px 0;">Hello <strong>{eName}</strong>,</p>
            <p style="margin: 0 0 16px 0;">
                Thank you for renewing <strong>{eClinic}</strong> on OPDHub. Here is your subscription payment receipt:
            </p>
            {table}
            {invoiceCallout}
            {BuildButton(billingUrl, "View Billing History", Accent.Obsidian)}
            """;

        return WrapLayout(
            $"Payment Receipt — INR {finalAmount:F2}",
            body,
            OpdHubSignature(),
            OpdHubFooter(),
            kicker: "OPDHub · Payment Receipt");
    }

    public string BuildGstTaxInvoiceEmail(
        string fullName,
        string clinicName,
        string billingName,
        string billingState,
        string? customerGstin,
        decimal subtotalAmount,
        decimal gstAmount,
        decimal totalAmount,
        string orderId,
        string? invoiceDownloadUrl)
    {
        var eName = Encode(fullName);
        var eClinic = Encode(clinicName);
        var eBilling = Encode(string.IsNullOrWhiteSpace(billingName) ? clinicName : billingName);
        var eState = Encode(string.IsNullOrWhiteSpace(billingState) ? "N/A" : billingState);
        var eGstin = Encode(string.IsNullOrWhiteSpace(customerGstin) ? "Unregistered (B2C)" : customerGstin);

        var invoiceRows = new List<(string Label, string Value)>
        {
            ("Billed To", $"<strong>{eBilling}</strong>"),
            ("Place of Supply", eState),
            ("Customer GSTIN", eGstin),
            ("SAC Code", "998314"),
            ("Taxable Value", $"INR {subtotalAmount:F2}")
        };
        invoiceRows.AddRange(BuildGstRows(billingState, gstAmount));
        invoiceRows.Add(("Invoice Total", $"<strong>INR {totalAmount:F2}</strong>"));
        invoiceRows.Add(("Order Reference", HighlightId(Encode(orderId))));

        var table = BuildTable(invoiceRows.ToArray());

        var callout = BuildCallout(
            "Attached PDF Tax Invoice",
            "Your GST-compliant PDF tax invoice is attached directly to this email for your accounting and Input Tax Credit (ITC) records.",
            Accent.Obsidian);

        var cta = BuildButton("https://opdhub.in/billing", "View Billing & Invoices", Accent.Blue);

        var body = $"""
            {BuildStatusBadge("Official Tax Invoice Attached", Accent.Green)}
            <p style="margin: 0 0 12px 0;">Hello <strong>{eName}</strong>,</p>
            <p style="margin: 0 0 16px 0;">
                Please find attached your official GST Tax Invoice issued by <strong>Proficed</strong> (GSTIN: <code>24AQYPG5679D1ZD</code>) for your OPDHub subscription.
            </p>
            {table}
            {callout}
            {cta}
            """;

        return WrapLayout(
            $"GST Tax Invoice — {eClinic}",
            body,
            OpdHubSignature(),
            OpdHubFooter(),
            kicker: "OPDHub · GST Tax Invoice");
    }

    public string BuildOtpEmail(string fullName, string otpCode, string purposeLabel)
    {
        var eName = Encode(fullName);
        var ePurpose = Encode(purposeLabel);
        var eOtp = Encode(otpCode);

        var callout = BuildCallout(
            "One-Time Verification Code",
            $"""<div style="font-size: 26px; font-weight: bold; letter-spacing: 6px; color: {TextPrimary}; font-family: monospace; margin: 4px 0;">{eOtp}</div>""",
            Accent.Blue,
            footnoteHtml: "This code expires in 15 minutes. If you did not request this, you can safely ignore this email.");

        var body = $"""
            {BuildStatusBadge("Security Verification", Accent.Blue)}
            <p style="margin: 0 0 12px 0;">Hello <strong>{eName}</strong>,</p>
            <p style="margin: 0 0 14px 0;">
                Use the 6-digit verification code below to complete your <strong>{ePurpose}</strong> request on OPDHub:
            </p>
            {callout}
            """;

        return WrapLayout(
            "OPDHub Verification Code",
            body,
            OpdHubSignature(),
            OpdHubFooter(),
            kicker: "OPDHub · Account Security");
    }

    public string BuildContactInquiryEmail(
        string senderName,
        string senderEmail,
        string? phone,
        string? clinicOrOrg,
        string subject,
        string messageBody,
        DateTime submittedUtc)
    {
        var istTime = submittedUtc.AddHours(5).AddMinutes(30);
        var eEmail = Encode(senderEmail);

        var table = BuildTable(
            ("Name", Encode(senderName)),
            ("Email", BuildLink($"mailto:{eEmail}", eEmail)),
            ("Phone", Encode(string.IsNullOrWhiteSpace(phone) ? "N/A" : phone)),
            ("Clinic / Organization", Encode(string.IsNullOrWhiteSpace(clinicOrOrg) ? "N/A" : clinicOrOrg)),
            ("Topic", Encode(subject)),
            ("Message", EncodeMultiline(messageBody)),
            ("Submitted On", $"{istTime:yyyy-MM-dd HH:mm:ss} IST (UTC+5:30)")
        );

        var body = $"""
            {BuildStatusBadge("New Inquiry", Accent.Obsidian)}
            <p style="margin: 0 0 16px 0;">A new inquiry was submitted on <strong>OPDHub</strong>. Below is a summary of the details received:</p>
            {table}
            """;

        var signature = BuildSignature(
            closing: "Automated Portal Alert,",
            senderTitle: "OPDHub Inquiry Service",
            links: [("OPDHub", _portalBaseUrl), ("Proficed", "https://proficed.com")]);

        var footer = $"""
            <p style="margin: 0;">
                Automated record of an inquiry submitted via {BuildFooterLink(_portalBaseUrl, "opdhub.in")}. Reply directly to {BuildFooterLink($"mailto:{eEmail}", eEmail)}.
            </p>
            """;

        return WrapLayout(
            $"OPDHub Inquiry — {subject}",
            body,
            signature,
            footer,
            kicker: "OPDHub · Contact Inquiry");
    }

    private string OpdHubSignature() => BuildSignature(
        closing: "Best regards,",
        senderTitle: "OPDHub Team — A Proficed Product",
        links: [
            ("OPDHub", _portalBaseUrl),
            ("Proficed", "https://proficed.com"),
            ("Support", $"mailto:{SupportEmail}")
        ]);

    private static string OpdHubFooter() => $"""
        <p style="margin: 0;">
            This is an official communication from OPDHub (a Proficed product). For support, write to {BuildFooterLink($"mailto:{SupportEmail}", SupportEmail)}.
        </p>
        """;

    private static string WrapLayout(
        string title,
        string bodyHtml,
        string signatureHtml,
        string footerHtml,
        string kicker = "OPDHub · Clinic Platform")
    {
        return $"""
            <!DOCTYPE html>
            <html lang="en">
            <head>
              <meta charset="utf-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              <title>{Encode(title)}</title>
            </head>
            <body style="margin: 0; padding: 24px 12px; background-color: #f1f5f9; font-family: 'Segoe UI', Arial, sans-serif; color: {TextBody};">
              <div style="max-width: 620px; margin: 0 auto; background-color: {SurfaceWhite}; border: 1px solid {BorderDefault};">
                <div style="background-color: {BrandAccent.Primary}; padding: 20px 28px; color: {SurfaceWhite};">
                  <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #cbd5e1; margin-bottom: 4px;">{Encode(kicker)}</div>
                  <div style="font-size: 19px; font-weight: bold; color: {SurfaceWhite};">{Encode(title)}</div>
                </div>
                <div style="padding: 26px 28px; font-size: 14px; line-height: 1.6; color: {TextBody};">
                  {bodyHtml}
                  <div style="margin-top: 26px; padding-top: 18px; border-top: 1px solid {BorderDefault}; font-size: 13px; color: {TextMuted};">
                    {signatureHtml}
                  </div>
                </div>
                <div style="background-color: {SurfaceTableHead}; padding: 14px 28px; border-top: 1px solid {BorderDefault}; font-size: 12px; color: {TextMuted}; line-height: 1.5;">
                  {footerHtml}
                </div>
              </div>
            </body>
            </html>
            """;
    }

    private static string BuildTable(params (string Label, string ValueHtml)[] rows)
    {
        var sb = new StringBuilder();
        sb.Append($"""<table style="width: 100%; border-collapse: collapse; margin: 0 0 18px 0; font-size: 13px; border: 1px solid {BorderDefault};"><tbody>""");
        for (int i = 0; i < rows.Length; i++)
        {
            var (label, val) = rows[i];
            var borderBottom = i < rows.Length - 1 ? $"border-bottom: 1px solid {BorderSubtle};" : string.Empty;
            sb.Append($"""
                <tr>
                  <td style="padding: 9px 12px; background-color: {SurfaceTableHead}; color: {TextTableHead}; font-weight: 600; width: 38%; {borderBottom}">{Encode(label)}</td>
                  <td style="padding: 9px 12px; color: {TextPrimary}; {borderBottom}">{val}</td>
                </tr>
                """);
        }
        sb.Append("</tbody></table>");
        return sb.ToString();
    }

    private static string BuildStatusBadge(string label, AccentTheme accent) => $"""
        <div style="margin-bottom: 14px;">
          <span style="display: inline-block; background-color: {accent.SoftBg}; color: {accent.Text}; border: 1px solid {accent.SoftBorder}; padding: 4px 10px; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.6px;">{Encode(label)}</span>
        </div>
        """;

    private static string BuildCallout(
        string title,
        string bodyHtml,
        AccentTheme accent,
        string? footnoteHtml = null)
    {
        var footnoteBlock = string.IsNullOrWhiteSpace(footnoteHtml)
            ? string.Empty
            : $"""<p style="margin: 8px 0 0 0; font-size: 12px; color: {TextFootnote}; font-style: italic; line-height: 1.5;">{footnoteHtml}</p>""";

        return $"""
            <div style="margin: 16px 0; padding: 12px 16px; background: {accent.SoftBg}; border: 1px solid {accent.SoftBorder}; border-left: 3px solid {accent.Primary};">
              <p style="margin: 0 0 6px 0; font-weight: bold; color: {accent.Text}; font-size: 13px; text-transform: uppercase; letter-spacing: 0.4px;">{Encode(title)}</p>
              <div style="margin: 0; color: {TextCalloutBody}; font-size: 14px; line-height: 1.6;">{bodyHtml}</div>
              {footnoteBlock}
            </div>
            """;
    }

    private static string BuildButton(string url, string label, AccentTheme? accent = null)
    {
        var theme = accent ?? BrandAccent;
        return $"""
            <div style="margin: 22px 0 4px 0;">
              <a href="{Encode(url)}" style="display: inline-block; background-color: {theme.Primary}; color: {SurfaceWhite}; padding: 11px 22px; text-decoration: none; font-weight: bold; font-size: 13px;">{Encode(label)}</a>
            </div>
            """;
    }

    private static string BuildSignature(
        string closing,
        string senderTitle,
        params (string Label, string Url)[] links)
    {
        var linkParts = string.Join(" &nbsp;|&nbsp; ", links.Select(l => BuildLink(Encode(l.Url), Encode(l.Label))));
        return $"""
            <p style="margin: 0;">{Encode(closing)}</p>
            <p style="margin: 2px 0 0 0; font-weight: bold; color: {TextPrimary};">{Encode(senderTitle)}</p>
            <p style="margin: 4px 0 0 0; font-size: 12px;">{linkParts}</p>
            """;
    }

    private static string HighlightId(string encodedId) =>
        $"""<strong style="color: {TextPrimary};">{encodedId}</strong>""";

    private static string BuildLink(string href, string label) =>
        $"""<a href="{href}" style="color: {BrandAccent.Primary}; font-weight: bold; text-decoration: underline;">{label}</a>""";

    private static string BuildFooterLink(string href, string label) =>
        $"""<a href="{href}" style="color: {BrandAccent.Primary}; text-decoration: underline;">{label}</a>""";

    private static string Encode(string value) => WebUtility.HtmlEncode(value);

    private static string EncodeMultiline(string value) =>
        WebUtility.HtmlEncode(value.Trim()).Replace("\r\n", "<br />").Replace("\n", "<br />");
}
