import { redirect } from "next/navigation";

/** Now part of /books. */
export default function MovedPage() {
  redirect("/books");
}
