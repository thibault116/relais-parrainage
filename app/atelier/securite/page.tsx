import { cookies } from "next/headers";
import { SecurityView } from "@/app/components/lab/security-view";
export default async function Page() { return <SecurityView csp={(await cookies()).get("mentora-lab")?.value === "1"} />; }
