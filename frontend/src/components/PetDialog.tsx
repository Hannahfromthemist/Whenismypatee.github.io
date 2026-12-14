import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { apiPut } from "@/lib/api";
import type { PlanState } from "@/lib/types";

export const FALLBACK_PET_IMG =
  "https://images.unsplash.com/photo-1543852786-1cf6624b9987?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85&w=400";

// Resize to a small square JPEG data URL so it can be stored directly with the plan.
function resizeImage(file: File, size = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("canvas"));
      const s = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("image"));
    img.src = url;
  });
}

export default function PetDialog({ plan }: { plan: PlanState | undefined }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const save = useMutation({
    mutationFn: () => apiPut<PlanState>("/plan/pet", { pet_name: name.trim(), pet_photo: photo }),
    onSuccess: (p) => {
      qc.setQueryData(["plan"], p);
      toast.success(`Profil de ${p.pet_name} enregistré`);
      setOpen(false);
    },
    onError: () => toast.error("Impossible d'enregistrer le profil"),
  });

  const onOpenChange = (o: boolean) => {
    if (o && plan) {
      setName(plan.pet_name);
      setPhoto(plan.pet_photo);
    }
    setOpen(o);
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast.error("Choisissez une image");
    try {
      setPhoto(await resizeImage(f));
    } catch {
      toast.error("Image illisible");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            data-testid="btn-edit-pet"
            disabled={!plan}
            className="gap-1.5 rounded-full border-sand-border bg-white"
          />
        }
      >
        <Pencil className="size-3.5" /> Modifier le profil
      </DialogTrigger>
      <DialogContent className="bg-white sm:max-w-md" data-testid="pet-dialog">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl text-navy">Profil de votre compagnon</DialogTitle>
          <DialogDescription>Son nom et sa photo apparaîtront dans l'en-tête.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-4">
          <button
            type="button"
            data-testid="pet-photo-picker"
            onClick={() => fileRef.current?.click()}
            className="group relative size-24 shrink-0 overflow-hidden rounded-2xl ring-4 ring-sand transition-transform duration-200 hover:scale-[1.03]"
          >
            <img src={photo ?? FALLBACK_PET_IMG} alt="Aperçu" className="size-full object-cover" data-testid="pet-photo-preview" />
            <span className="absolute inset-0 grid place-items-center bg-ink/50 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
              <Camera className="size-6" />
            </span>
          </button>
          <div className="space-y-2">
            <Button variant="outline" size="sm" data-testid="btn-upload-photo" onClick={() => fileRef.current?.click()} className="gap-1.5">
              <Camera className="size-3.5" /> Choisir une photo
            </Button>
            {photo && (
              <Button variant="ghost" size="sm" data-testid="btn-remove-photo" onClick={() => setPhoto(null)} className="gap-1.5 text-destructive">
                <Trash2 className="size-3.5" /> Retirer
              </Button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} data-testid="pet-photo-input" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pet-name">Nom</Label>
          <Input
            id="pet-name"
            data-testid="pet-name-input"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex. Minou"
          />
        </div>
        <DialogFooter>
          <Button
            data-testid="btn-save-pet"
            disabled={!name.trim() || save.isPending}
            onClick={() => save.mutate()}
            className="bg-navy text-white hover:bg-navy-hover"
          >
            Enregistrer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
