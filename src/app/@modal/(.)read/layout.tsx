import { ReaderDialog } from "@/components/read/reader-dialog";

/** Chapter links clicked on desktop land here: the reader in a window over the current page. */
export default function ReaderDialogLayout({ children }: { children: React.ReactNode }) {
  return <ReaderDialog>{children}</ReaderDialog>;
}
