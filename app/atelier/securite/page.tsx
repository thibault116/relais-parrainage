import { headers } from "next/headers";
import { SecurityView } from "@/app/components/lab/security-view";
export default async function Page() { return <SecurityView csp={!!(await headers()).get("x-nonce")} />; }
