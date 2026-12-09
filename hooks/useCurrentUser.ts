"use client";

import { createContext, useContext } from "react";
import type { Database } from "@/lib/database.types";

export interface CurrentUser {
  id: string;
  fullName: string;
  role: Database["public"]["Enums"]["app_role"];
}

const CurrentUserContext = createContext<CurrentUser | null>(null);

export const CurrentUserProvider = CurrentUserContext.Provider;

export function useCurrentUser(): CurrentUser | null {
  return useContext(CurrentUserContext);
}
