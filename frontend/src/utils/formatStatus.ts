export function formatClinicStatus(status?: string | null, isExpired?: boolean): string {
  if (isExpired) return "EXPIRED";
  switch ((status || "").toLowerCase()) {
    case "trialing":
    case "trial":
      return "FREE TRIAL";
    case "active":
      return "ACTIVE";
    case "expired":
      return "EXPIRED";
    case "suspended":
      return "SUSPENDED";
    default:
      return (status || "FREE TRIAL").toUpperCase();
  }
}
