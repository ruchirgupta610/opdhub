using Microsoft.EntityFrameworkCore;
using OPDHub.Api.Data;
using OPDHub.Api.Models;

namespace OPDHub.Api.Services;

public class SubscriptionPaymentService
{
    private readonly AppDbContext _db;
    private readonly EmailDispatcherService _email;
    private readonly EmailTemplateService _templates;

    public SubscriptionPaymentService(
        AppDbContext db,
        EmailDispatcherService email,
        EmailTemplateService templates)
    {
        _db = db;
        _email = email;
        _templates = templates;
    }

    public async Task<bool> MarkPaymentPaidAsync(
        SubscriptionPayment payment,
        string paymentId,
        string? signature,
        CancellationToken ct = default)
    {
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        var now = DateTime.UtcNow;

        int rowsAffected = await _db.Database.ExecuteSqlAsync(
            $"UPDATE SubscriptionPayments SET Status = 'paid', RazorpayPaymentId = {paymentId}, RazorpaySignature = {signature}, PaidAt = {now} WHERE Id = {payment.Id} AND Status != 'paid'",
            ct);

        if (rowsAffected != 1)
        {
            await tx.CommitAsync(ct);
            return false;
        }

        payment.Status = "paid";
        payment.RazorpayPaymentId = paymentId;
        payment.RazorpaySignature = signature;
        payment.PaidAt = now;

        var clinic = payment.Clinic ?? await _db.Clinics.FirstAsync(c => c.Id == payment.ClinicId, ct);
        var currentExpiry = clinic.SubscriptionEndsAt ?? clinic.TrialEndsAt ?? now;
        var baseStart = currentExpiry > now ? currentExpiry : now;

        clinic.Status = "active";
        clinic.SubscriptionEndsAt = baseStart.AddDays(payment.DaysAdded);

        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        var owner = await _db.Users.FirstOrDefaultAsync(u => u.ClinicId == clinic.Id && u.Role == "doctor", ct);
        if (owner != null)
        {
            await _email.SendAsync(
                clinic.Id,
                owner.Email,
                $"OPDHub Payment Receipt — INR {payment.FinalAmount:F2}",
                _templates.BuildPaymentReceiptEmail(
                    owner.FullName,
                    clinic.Name,
                    payment.SubtotalAmount > 0 ? payment.SubtotalAmount : payment.FinalAmount,
                    payment.GstAmount,
                    payment.FinalAmount,
                    payment.DiscountPercent,
                    payment.BillingState,
                    payment.CustomerGstin,
                    clinic.SubscriptionEndsAt!.Value,
                    payment.RazorpayOrderId,
                    payment.RazorpayPaymentId,
                    payment.BillingName,
                    payment.BillingAddress),
                "payment_receipt");
        }

        return true;
    }
}
