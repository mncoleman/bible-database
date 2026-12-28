import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/server";
import ResourcesPage from "./resources/page";

export default async function Home() {
  if (await getSessionUser()) redirect("/today");
  return <ResourcesPage />;
}
