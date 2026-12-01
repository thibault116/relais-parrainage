"use client";
import {createContext,useContext,type ReactNode} from "react";
import {initialProfile,type Profile} from "@/lib/profile";
export type PreviewRole = "mentor" | "beginner";
const Context=createContext<PreviewRole|null>(null);
export function RolePreviewProvider({role,children}:{role:PreviewRole|null;children:ReactNode}) {
  return <Context.Provider value={role}>{children}</Context.Provider>;
}
export const useRolePreview=()=>useContext(Context);
export function previewMember(role:PreviewRole):Profile {
  return {...initialProfile,id:"preview-member",role,name:role==="mentor"?"Parrain aperçu":"Débutant aperçu",bio:"",experience:role==="mentor"?12:0,capacity:role==="mentor"?1:0};
}
