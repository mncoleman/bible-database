"use client";

import { useMe } from "@/hooks/use-me";

export function useIsAdmin() {
  const { data, ...rest } = useMe();
  return { ...rest, data: data?.isAdmin ?? false };
}
