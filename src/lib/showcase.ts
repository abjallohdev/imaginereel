/** Services, portfolio and testimonials: the shapes shared by the website and the dashboard. */
import type { Currency } from "@/lib/studio/entities";
import { money } from "@/lib/studio/money";

export type PricingModel = "quote" | "fixed" | "starting_from" | "hourly" | "daily" | "package";

export type Service = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  pricing_model: PricingModel;
  base_price: number | null;
  currency: Currency;
  addons: string | null;
  delivery_time: string | null;
  available: boolean;
  featured: boolean;
};

export type PublicWork = {
  id: string;
  title: string;
  category: string;
  summary: string | null;
  client_credit: string | null;
  image_url: string | null;
  video_url: string | null;
  featured: boolean;
  published_at: string | null;
};

export type PortfolioItem = PublicWork & {
  created_at: string;
  project_id: string | null;
  client_cleared: boolean;
  status: "draft" | "in_review" | "published";
  review_note: string | null;
};

export type PublicTestimonial = { id: string; quote: string; author: string; role: string | null };

export type Testimonial = PublicTestimonial & {
  created_at: string;
  project_id: string | null;
  consent: boolean;
  status: "draft" | "published";
};

export function priceLabel({ pricing_model, base_price, currency }: Pick<Service, "pricing_model" | "base_price" | "currency">) {
  if (pricing_model === "quote" || base_price === null) return "Price on request";
  const price = money(Number(base_price), currency);
  if (pricing_model === "starting_from") return `From ${price}`;
  if (pricing_model === "hourly") return `${price} per hour`;
  if (pricing_model === "daily") return `${price} per day`;
  if (pricing_model === "package") return `${price} package`;
  return price;
}
