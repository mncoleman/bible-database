import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";

export function JoinButton({ variant }: { variant?: "default" | "outline" }) {
  return (
    <Button asChild variant={variant}>
      <a href="https://t.me/+iwHOI9c9jVw1NDUx" target="_blank" rel="noopener noreferrer">
        <Send className="mr-1 h-4 w-4" />
        Join on Telegram
      </a>
    </Button>
  );
}
