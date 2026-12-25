import "server-only";
import { siteTexts } from "./edits/catalog";

/**
 * Facts about the owner as the legal pages need them: the placeholders of ./siteOwner.ts, or what the owner filled in
 * at /admin/site.
 */
export async function getLegal() {
  const t = await siteTexts();
  return {
    controllerName: t["owner.legal-name"],
    controllerId: t["owner.company-id"],
    controllerAddress: t["owner.address"],
    privacyEmail: t["owner.privacy-email"],
    hostingLocation: t["owner.hosting"],
    internationalTransfers: t["owner.transfers"],
    minimumAge: t["owner.minimum-age"],
    logRetention: t["owner.log-retention"],
    euRepresentative: t["owner.eu-representative"],
    privacyUpdated: t["owner.privacy-updated"],
    coordinatorName: t["owner.accessibility-name"],
    coordinatorPhone: t["owner.accessibility-phone"],
    coordinatorEmail: t["owner.accessibility-email"],
  };
}
