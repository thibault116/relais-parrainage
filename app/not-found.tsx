import NotFoundPage from "next/dist/client/components/builtin/not-found";
import { BinoLost } from "./components/pepite/bino-gate";
// Si Bino est éteint, on retrouve la page d'origine.
export default function NotFound() { return <BinoLost><NotFoundPage /></BinoLost>; }
