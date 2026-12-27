"use client";

import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { buildInvite } from "./invite-message";
import { InviteShare } from "./invite-share";

/** Brings the invite message back for someone who has not signed in yet. */
export function SendInviteButton({
  name,
  email,
  link,
  mobile,
}: {
  name: string | null;
  email: string;
  link: string;
  mobile: string | null;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <MessageCircle data-icon="inline-start" />
          Send invite
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Send invite</DialogTitle>
          <DialogDescription>
            They have not signed in yet. Send them this message.
          </DialogDescription>
        </DialogHeader>
        <InviteShare
          invite={buildInvite(name ?? "there", email, link, mobile)}
        />
      </DialogContent>
    </Dialog>
  );
}
