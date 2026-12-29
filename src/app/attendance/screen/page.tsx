import { StudioScreen } from "@/components/attendance/screen";
import { SITE } from "@/lib/content";

export default function ScreenPage() {
  return <StudioScreen studio={SITE.name} />;
}
