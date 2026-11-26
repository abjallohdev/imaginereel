import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <PageHeader
      crumbs={[{ label: "Not found" }]}
      title="That record isn’t here"
      description="It may have been deleted."
      actions={
        <Link href="/admin/enquiries" className={buttonVariants()}>
          Back to enquiries
        </Link>
      }
    />
  );
}
