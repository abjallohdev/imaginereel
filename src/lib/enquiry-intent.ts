import type { ENQUIRY_TYPES } from "@/lib/content";

/** Lets a call-to-action elsewhere on the page preselect the contact form's discipline. */
export const ENQUIRY_TYPE_EVENT = "studio:enquiry-type";

export type EnquiryType = (typeof ENQUIRY_TYPES)[number];

export function requestEnquiryType(type: EnquiryType) {
  window.dispatchEvent(new CustomEvent<EnquiryType>(ENQUIRY_TYPE_EVENT, { detail: type }));
}
