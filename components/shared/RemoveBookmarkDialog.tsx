"use client";

import { useState } from "react";
import { Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { removeBookmark } from "@/lib/reader/bookmarks";

interface RemoveBookmarkDialogProps {
  storyId: string;
  storyTitle: string;
}

/**
 * Confirmation modal for removing a bookmark from the Bookmarks page. Mirrors
 * the admin DeleteConfirmDialog pattern but is reader-facing and local: the
 * removal is a synchronous localStorage mutation, not a server action.
 */
export function RemoveBookmarkDialog({ storyId, storyTitle }: RemoveBookmarkDialogProps) {
  const [open, setOpen] = useState(false);

  function handleConfirm() {
    removeBookmark(storyId);
    toast.success("Bookmark removed.");
    setOpen(false);
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="text-destructive hover:text-destructive hover:border-destructive/40 h-8 gap-1.5"
          title="Remove bookmark"
        >
          <Trash2Icon className="size-3.5" aria-hidden />
          Remove
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove bookmark?</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to remove your bookmark for “{storyTitle}”? This can’t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              handleConfirm();
            }}
          >
            Remove
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
