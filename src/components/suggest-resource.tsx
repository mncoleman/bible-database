"use client";

import { PublicForm } from "@/components/public-form";
import { Textarea } from "@/components/textarea";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SuggestResource({ siteKey }: { siteKey: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">Suggest one</Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Suggest a resource</DialogTitle>
        </DialogHeader>
        <PublicForm
          siteKey={siteKey}
          action="/api/suggestions"
          submitLabel="Send suggestion"
          done={<p className="font-medium">Thank you! Your suggestion was sent.</p>}
        >
          <div className="grid gap-2">
            <Label htmlFor="text">What do you recommend?</Label>
            <Textarea id="text" name="text" required maxLength={1500} placeholder="A name or link, and why you like it" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="suggest-name">
              Your name <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input id="suggest-name" name="name" maxLength={80} autoComplete="name" />
          </div>
        </PublicForm>
      </DialogContent>
    </Dialog>
  );
}
