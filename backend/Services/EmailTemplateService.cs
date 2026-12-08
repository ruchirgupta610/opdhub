using System.Net;

namespace OPDHub.Api.Services;

public class EmailTemplateService
{
    private const string DefaultPortalUrl = "https://opdhub.in";
    private const string SupportEmail = "hello@opdhub.in";
    private readonly string _portalBaseUrl;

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

        var body = $@"
            {BuildStatusBadge("14-Day Free Trial Active", isNegative: false)}
            <p style='margin: 0 0 12px 0; color: #334155; font-size: 14px; line-height: 1.6;'>Hello <strong>{eName}</strong>,</p>
            <p style='margin: 0 0 14px 0; color: #334155; font-size: 14px; line-height: 1.6;'>
                Welcome to <strong>OPDHub</strong>! Your clinic workspace for <strong>{eClinic}</strong> is ready and your 14-day free trial is now active.
            </p>
            <table style='width: 100%; border-collapse: collapse; margin: 0 0 16px 0; font-size: 13px; border: 1px solid #e2e8f0;'>
                <tr>
                    <td style='padding: 8px 12px; background: #f8fafc; color: #64748b; border-bottom: 1px solid #e2e8f0; width: 40%;'>Clinic</td>
                    <td style='padding: 8px 12px; color: #0f172a; font-weight: bold; border-bottom: 1px solid #e2e8f0;'>{eClinic}</td>
                </tr>
                <tr>
                    <td style='padding: 8px 12px; background: #f8fafc; color: #64748b; border-bottom: 1px solid #e2e8f0;'>Included Seats</td>
                    <td style='padding: 8px 12px; color: #0f172a; border-bottom: 1px solid #e2e8f0;'>2 Users (1 Doctor + 1 Receptionist)</td>
                </tr>
                <tr>
                    <td style='padding: 8px 12px; background: #f8fafc; color: #64748b;'>Trial Ends On</td>
                    <td style='padding: 8px 12px; color: #0f172a; font-weight: bold;'>{eDate}</td>
                </tr>
            </table>
            <p style='margin: 0 0 4px 0; color: #334155; font-size: 14px; line-height: 1.6;'>
                You can add your receptionist account from <strong>Settings</strong> and start managing your live OPD queue immediately.
            </p>
            {BuildButton(Encode(_portalBaseUrl), "Open OPDHub Workspace")}";

        return BuildEmailLayout(
            kicker: "OPDHub Clinic Platform",
            title: "Welcome to OPDHub — Trial Activated",
            bodyHtml: body,
            footerHtml: BuildTransactionalFooter());
    }

    public string BuildRenewalReminderEmail(string fullName, string clinicName, int daysLeft, string currentStatus)
    {
        var eName = Encode(fullName);
        var eClinic = Encode(clinicName);
        var eStatus = Encode(currentStatus.ToUpperInvariant());
        var billingUrl = Encode($"{_portalBaseUrl}/billing");

        var body = $@"
            {BuildStatusBadge($"{daysLeft} Day(s) Remaining", isNegative: daysLeft <= 3)}
            <p style='margin: 0 0 12px 0; color: #334155; font-size: 14px; line-height: 1.6;'>Hello <strong>{eName}</strong>,</p>
            <p style='margin: 0 0 14px 0; color: #334155; font-size: 14px; line-height: 1.6;'>
                Your <strong>{eStatus}</strong> plan for <strong>{eClinic}</strong> expires in <strong>{daysLeft} day(s)</strong>.
                Renew early to unlock automatic early-renewal discounts and keep your OPD queue running without interruption.
            </p>
            {BuildButton(billingUrl, "Renew Subscription")}";

        return BuildEmailLayout(
            kicker: "OPDHub Billing Reminder",
            title: $"Renewal Reminder — {daysLeft} Day(s) Left",
            bodyHtml: body,
            footerHtml: BuildTransactionalFooter());
    }

    public string BuildSubscriptionExpiredEmail(string fullName, string clinicName, DateTime expiredAt)
    {
        var eName = Encode(fullName);
        var eClinic = Encode(clinicName);
        var eDate = Encode(expiredAt.ToString("dd MMM yyyy"));
        var billingUrl = Encode($"{_portalBaseUrl}/billing");

        var body = $@"
            {BuildStatusBadge("Subscription Expired", isNegative: true)}
            <p style='margin: 0 0 12px 0; color: #334155; font-size: 14px; line-height: 1.6;'>Hello <strong>{eName}</strong>,</p>
            <p style='margin: 0 0 14px 0; color: #334155; font-size: 14px; line-height: 1.6;'>
                Your plan for <strong>{eClinic}</strong> expired on <strong>{eDate}</strong>. Your existing patient records and bills remain safely stored, and you can resume full OPD operations anytime by renewing from the Subscription page.
            </p>
            {BuildButton(billingUrl, "Renew Now")}";

        return BuildEmailLayout(
            kicker: "OPDHub Billing Notice",
            title: "Your OPDHub Plan Has Expired",
            bodyHtml: body,
            footerHtml: BuildTransactionalFooter());
    }

    public string BuildPaymentReceiptEmail(
        string fullName,
        string clinicName,
        decimal amountPaid,
        int discountPercent,
        DateTime activeUntil,
        string orderId)
    {
        var eName = Encode(fullName);
        var eClinic = Encode(clinicName);
        var eDate = Encode(activeUntil.ToString("dd MMM yyyy"));
        var eOrder = Encode(orderId);
        var billingUrl = Encode($"{_portalBaseUrl}/billing");

        var body = $@"
            {BuildStatusBadge("Payment Confirmed", isNegative: false)}
            <p style='margin: 0 0 12px 0; color: #334155; font-size: 14px; line-height: 1.6;'>Hello <strong>{eName}</strong>,</p>
            <p style='margin: 0 0 14px 0; color: #334155; font-size: 14px; line-height: 1.6;'>
                Thank you for renewing <strong>{eClinic}</strong> on OPDHub. Here is your subscription payment summary:
            </p>
            <table style='width: 100%; border-collapse: collapse; margin: 0 0 16px 0; font-size: 13px; border: 1px solid #e2e8f0;'>
                <tr>
                    <td style='padding: 8px 12px; background: #f8fafc; color: #64748b; border-bottom: 1px solid #e2e8f0; width: 40%;'>Order Reference</td>
                    <td style='padding: 8px 12px; color: #0f172a; border-bottom: 1px solid #e2e8f0;'>{eOrder}</td>
                </tr>
                <tr>
                    <td style='padding: 8px 12px; background: #f8fafc; color: #64748b; border-bottom: 1px solid #e2e8f0;'>Amount Paid</td>
                    <td style='padding: 8px 12px; color: #0f172a; font-weight: bold; border-bottom: 1px solid #e2e8f0;'>INR {amountPaid:F2} ({discountPercent}% early-renewal discount)</td>
                </tr>
                <tr>
                    <td style='padding: 8px 12px; background: #f8fafc; color: #64748b;'>Active Until</td>
                    <td style='padding: 8px 12px; color: #0f172a; font-weight: bold;'>{eDate}</td>
                </tr>
            </table>
            {BuildButton(billingUrl, "View Billing History")}";

        return BuildEmailLayout(
            kicker: "OPDHub Payment Receipt",
            title: $"Payment Receipt — INR {amountPaid:F2}",
            bodyHtml: body,
            footerHtml: BuildTransactionalFooter());
    }

    public string BuildOtpEmail(string fullName, string otpCode, string purposeLabel)
    {
        var eName = Encode(fullName);
        var eCode = Encode(otpCode);
        var ePurpose = Encode(purposeLabel);

        var body = $@"
            {BuildStatusBadge("Verification Code", isNegative: false)}
            <p style='margin: 0 0 12px 0; color: #334155; font-size: 14px; line-height: 1.6;'>Hello <strong>{eName}</strong>,</p>
            <p style='margin: 0 0 14px 0; color: #334155; font-size: 14px; line-height: 1.6;'>
                Use the 6-digit verification code below to complete your <strong>{ePurpose}</strong> request on OPDHub. This code expires in <strong>15 minutes</strong>.
            </p>
            <div style='margin: 20px 0; padding: 16px; background: #f8fafc; border: 1px solid #e2e8f0; text-align: center;'>
                <span style='font-size: 28px; font-weight: bold; letter-spacing: 8px; color: #0f172a;'>{eCode}</span>
            </div>
            <p style='margin: 0; color: #64748b; font-size: 13px; line-height: 1.5;'>
                If you did not request this, you can safely ignore this email.
            </p>";

        return BuildEmailLayout(
            kicker: "OPDHub Account Security",
            title: $"Your Verification Code — {eCode}",
            bodyHtml: body,
            footerHtml: BuildTransactionalFooter());
    }

    private string BuildEmailLayout(string kicker, string title, string bodyHtml, string footerHtml)
    {
        var eKicker = Encode(kicker);
        var eTitle = Encode(title);
        var ePortalUrl = Encode(_portalBaseUrl);

        return $@"
        <div style='font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; background-color: #ffffff;'>
            <div style='border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 16px;'>
                <p style='margin: 0; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.8px; color: #2563eb;'>
                    {eKicker}
                </p>
                <h2 style='margin: 4px 0 0 0; color: #0f172a; font-size: 18px;'>{eTitle}</h2>
            </div>
            <div>
                {bodyHtml}
            </div>
            <div style='margin-top: 24px; padding-top: 14px; border-top: 1px solid #f1f5f9; color: #334155; font-size: 13px; line-height: 1.5;'>
                <p style='margin: 0;'>Warm regards,</p>
                <p style='margin: 2px 0 0 0; font-weight: bold; color: #0f172a;'>OPDHub Team</p>
                <p style='margin: 2px 0 0 0; font-size: 12px;'>
                    <a href='{ePortalUrl}' style='color: #2563eb; text-decoration: none;'>{ePortalUrl}</a>
                </p>
            </div>
            <div style='margin-top: 16px; padding-top: 12px; border-top: 1px solid #e2e8f0; color: #64748b; font-size: 12px; line-height: 1.5;'>
                {footerHtml}
            </div>
        </div>";
    }

    private static string BuildButton(string encodedUrl, string label)
    {
        var eLabel = Encode(label);
        return $@"
            <div style='margin: 24px 0;'>
                <a href='{encodedUrl}' style='display: inline-block; background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; font-weight: bold; font-size: 14px;'>{eLabel}</a>
            </div>";
    }

    private static string BuildStatusBadge(string label, bool isNegative)
    {
        var eLabel = Encode(label);
        var bg = isNegative ? "#fef2f2" : "#eff6ff";
        var fg = isNegative ? "#dc2626" : "#2563eb";
        var border = isNegative ? "#fecaca" : "#bfdbfe";

        return $@"
            <div style='margin-bottom: 14px;'>
                <span style='display: inline-block; background-color: {bg}; color: {fg}; border: 1px solid {border}; padding: 4px 10px; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.6px;'>{eLabel}</span>
            </div>";
    }

    private static string BuildTransactionalFooter()
    {
        return $@"
            <p style='margin: 0 0 6px 0;'>
                This is an official notification from OPDHub. Replies to this email are directed to <a href='mailto:{SupportEmail}' style='color: #2563eb;'>{SupportEmail}</a>.
            </p>
            <p style='margin: 0; font-size: 11px; color: #94a3b8;'>
                OPDHub is a product of Proficed. If you did not expect this email, please contact <a href='mailto:{SupportEmail}' style='color: #64748b;'>{SupportEmail}</a>.
            </p>";
    }

    private static string Encode(string value) => WebUtility.HtmlEncode(value);
}
