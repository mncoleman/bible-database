"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { InfoTip } from "@/components/simple/info-tip";
import { Segmented } from "@/components/simple/ui";
import { socialCall } from "@/hooks/use-social";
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
  return (
    <div className="flex items-center">
      {/* The smallest phones have no room for it beside the heading. */}
      <span className="max-[359px]:hidden"><InfoTip label="About public and private">
        Public: anyone here can find you by name and ask to be friends. Private: only people in your groups, or with
        your invite link, can. Either way, only friends and groups see your reading.
      </InfoTip></span>
      <div className="[&_button]:px-2.5 max-[359px]:[&_button]:px-1.5">
        <Segmented
          label="Profile"
          value={social.profile.findable ? "public" : "private"}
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
