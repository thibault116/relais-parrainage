import NotFoundPage from "next/dist/client/components/builtin/not-found";
import { BinoLost } from "./components/pepite/bino-gate";
// La page de Bino n'existe que pour le compte principal : les autres gardent la page d'origine.
export default function NotFound() { return <BinoLost><NotFoundPage /></BinoLost>; }
