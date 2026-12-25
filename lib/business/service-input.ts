import { failure } from "@/lib/http";
import { loadTradeSlug } from "@/lib/business/home";
import { validateService } from "@/lib/business/validation";
import { CATERING_DEFAULT_MINUTES, isCateringKind, validateCateringItem } from "@/lib/catering";

// Turns the owner's form into the columns to save.
// Catering items (package, dish, add-on) only for catering businesses.
export async function serviceColumnsFromBody(
  body: unknown,
  establishmentId: string
): Promise<{ ok: true; columns: Record<string, unknown> } | { ok: false; response: Response }> {
  const kind = (body as { kind?: unknown } | null)?.kind;

  if (isCateringKind(kind)) {
    if ((await loadTradeSlug(establishmentId)) !== "catering") {
      return { ok: false, response: failure(400, "wrong_trade", "Packages, dishes and add-ons are for catering businesses.") };
    }
    const input = validateCateringItem(body);
    if (!input.ok) return { ok: false, response: failure(400, "validation_failed", "Please fix the highlighted fields.", input.errors) };
    const v = input.value;
    return {
      ok: true,
      columns: {
        kind: v.kind,
        name: v.name,
        description: v.description,
        category: v.category,
        pricing: "fixed",
        price_from: v.priceFrom,
        price_unit: v.priceUnit,
        min_guests: v.minGuests,
        includes: v.includes,
        sizes: v.sizes,
        addon_role: v.addonRole,
        // the owner decides after a call if a venue visit is needed
        needs_site_visit: false,
        // the event time is agreed in the quotation
        duration_min_minutes: null,
        duration_minutes: CATERING_DEFAULT_MINUTES,
      },
    };
  }

  const input = validateService(body);
  if (!input.ok) return { ok: false, response: failure(400, "validation_failed", "Please fix the highlighted fields.", input.errors) };
  const v = input.value;
  return {
    ok: true,
    columns: {
      name: v.name,
      description: v.description,
      category: v.category,
      pricing: v.pricing,
      price_from: v.priceFrom,
      duration_min_minutes: v.durationMinMinutes,
      duration_minutes: v.durationMinutes,
      needs_site_visit: v.needsSiteVisit,
    },
  };
}