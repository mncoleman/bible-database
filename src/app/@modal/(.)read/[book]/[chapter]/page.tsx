import { Chapter, type ChapterProps } from "@/components/read/chapter";

export default function ChapterDialogPage(props: ChapterProps) {
  return <Chapter {...props} inDialog />;
}
