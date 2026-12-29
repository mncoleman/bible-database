"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { InfoTip } from "@/components/simple/info-tip";
import { Segmented } from "@/components/simple/ui";
import { socialCall } from "@/hooks/use-social";
import { VISIBILITY_TEXT } from "@/lib/social/visibility";
import type { Social } from "@/lib/social/types";

/** Public or private, saved as it's switched. */
export function Visibility({ social }: { social: Social }) {
  const qc = useQueryClient();
  const show = (findable: boolean) =>
    qc.setQueryData<Social>(["social"], (old) => old && { ...old, profile: { ...old.profile, findable } });
  const save = useMutation({
    mutationFn: (isPublic: boolean) => socialCall("visibility", { public: isPublic }),
    onMutate: async (isPublic) => {
      await qc.cancelQueries({ queryKey: ["social"], exact: true });
      show(isPublic);
    },
    onError: (e, isPublic) => {
      show(!isPublic);
      toast.error(e.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["social"], exact: true }),
  });
  const value = social.profile.findable ? "public" : "private";
  return (
    <div className="flex items-center">
      {/* The smallest phones have no room for it beside the heading. */}
      <span className="max-[359px]:hidden"><InfoTip label="About public and private">
        {VISIBILITY_TEXT[value]}
      </InfoTip></span>
      <div className="[&_button]:px-2.5 max-[359px]:[&_button]:px-1.5">
        <Segmented
          label="Profile"
          value={value}
          options={[
            { value: "public", label: "Public" },
            { value: "private", label: "Private" },
          ]}
          onChange={(v) => save.mutate(v === "public")}
        />
      </div>
    </div>
  );
}
