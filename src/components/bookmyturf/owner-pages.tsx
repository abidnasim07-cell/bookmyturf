import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { z } from "zod";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ImagePlus,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

import { useAuth } from "@/components/bookmyturf/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  courtSetupQueryOptions,
  formatInr,
  formatKolkataDate,
  formatKolkataTime,
  friendlyError,
  indianPhoneSchema,
  isValidSameDayTimeRange,
  ownerBookingsQueryOptions,
  ownerCourtsQueryOptions,
  ownerProfileQueryOptions,
  ownerTurfsQueryOptions,
  removeTurfPhoto,
  slotQueryOptions,
  turfDetailQueryOptions,
  turfSchema,
  uploadTurfPhoto,
  INDIA_TIME_ZONE,
  TURF_AMENITIES,
  TURF_SPORTS,
  WEEKDAYS,
  todayInKolkata,
  shiftKolkataDate,
  type CourtHour,
  type OwnerBooking,
  type PricingRule,
  type Turf,
  type TurfFormValues,
} from "@/lib/bookmyturf";

function PageTitle({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold">{title}</h1>
        {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

const TURF_STATUS_BADGE: Record<string, { label: string; dot: string }> = {
  approved: { label: "Live", dot: "bg-primary" },
  pending: { label: "Waiting for review", dot: "bg-status-held" },
  rejected: { label: "Not approved", dot: "bg-destructive" },
  hidden: { label: "Hidden by admin", dot: "bg-status-past" },
};

function TurfStatusBadge({ status }: { status: string }) {
  const item = TURF_STATUS_BADGE[status] ?? TURF_STATUS_BADGE["pending"]!;
  return (
    <Badge variant="secondary" className="gap-1">
      <span className={`size-2 rounded-full ${item.dot}`} />
      {item.label}
    </Badge>
  );
}

function ErrorText({ children }: { children: string }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  );
}

export function OwnerTurfsPage() {
  const { data: turfs } = useSuspenseQuery(ownerTurfsQueryOptions());
  const { data: courts } = useSuspenseQuery(ownerCourtsQueryOptions());
  const countByTurf = new Map<string, number>();
  for (const court of courts)
    countByTurf.set(court.turf_id, (countByTurf.get(court.turf_id) ?? 0) + 1);

  return (
    <div className="space-y-7">
      <PageTitle
        title="My turfs"
        description="Manage your venues and their courts."
        action={
          <Button asChild>
            <Link to="/owner/turfs/new">
              <Plus aria-hidden="true" />
              Add turf
            </Link>
          </Button>
        }
      />
      {turfs.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {turfs.map((turf) => (
            <Link
              key={turf.id}
              to="/owner/turfs/$id"
              params={{ id: turf.id }}
              className="group block"
            >
              <Card className="overflow-hidden rounded-2xl border-border shadow-sm transition-shadow group-hover:shadow-md">
                <div className="relative aspect-[1.7/1] bg-secondary">
                  {turf.photos[0] ? (
                    <img
                      src={turf.photos[0]}
                      alt={turf.name}
                      className="size-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-primary">
                      <MapPin className="size-8" aria-hidden="true" />
                    </div>
                  )}
                  <span className="absolute left-3 top-3">
                    <TurfStatusBadge status={turf.status} />
                  </span>
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-semibold">{turf.name}</h2>
                      <p className="mt-1 truncate text-sm text-muted-foreground">
                        {turf.area ? `${turf.area}, ` : ""}
                        {turf.city}
                      </p>
                    </div>
                    <Badge variant="outline">{countByTurf.get(turf.id) ?? 0} courts</Badge>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <section className="border-y border-border py-12 text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-accent text-primary">
            <MapPin className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl font-semibold">List your first turf</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Add a venue and its details. It goes live as soon as you save.
          </p>
          <Button asChild className="mt-5">
            <Link to="/owner/turfs/new">
              <Plus aria-hidden="true" />
              Add your turf
            </Link>
          </Button>
        </section>
      )}
    </div>
  );
}

export function TurfFormPage({ existingTurf }: { existingTurf?: Turf }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [photos, setPhotos] = useState<string[]>(existingTurf?.photos ?? []);
  const [removedPhotos, setRemovedPhotos] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [message, setMessage] = useState("");
  const form = useForm<TurfFormValues>({
    resolver: zodResolver(turfSchema),
    defaultValues: existingTurf
      ? {
          name: existingTurf.name,
          description: existingTurf.description,
          city: existingTurf.city,
          area: existingTurf.area,
          address: existingTurf.address,
          latitude: existingTurf.latitude?.toString() ?? "",
          longitude: existingTurf.longitude?.toString() ?? "",
          amenities: existingTurf.amenities,
        }
      : {
          name: "",
          description: "",
          city: "Kolkata",
          area: "",
          address: "",
          latitude: "",
          longitude: "",
          amenities: [],
        },
  });

  const nextStep = async () => {
    setMessage("");
    if (step === 0) {
      const valid = await form.trigger([
        "name",
        "description",
        "city",
        "area",
        "address",
        "latitude",
        "longitude",
      ]);
      if (!valid) return;
    }
    setStep((current) => Math.min(current + 1, 2));
  };

  const choosePhotos = (files: FileList | null) => {
    if (!files) return;
    const remaining = Math.max(0, 8 - photos.length - newFiles.length);
    const selected = Array.from(files).slice(0, remaining);
    if (selected.length < files.length) toast.error("A turf can have up to eight photos.");
    setNewFiles((current) => [...current, ...selected]);
  };

  const save = form.handleSubmit(async (values) => {
    if (!user) {
      setMessage("Please sign in again before saving this turf.");
      return;
    }
    setMessage("");
    let turfId = existingTurf?.id;
    let createdNow = false;
    const payload = {
      name: values.name,
      description: values.description,
      city: values.city,
      area: values.area,
      address: values.address,
      latitude: values.latitude ? Number(values.latitude) : null,
      longitude: values.longitude ? Number(values.longitude) : null,
      amenities: values.amenities,
      photos,
    };
    try {
      if (turfId) {
        const { error } = await supabase.from("turfs").update(payload).eq("id", turfId);
        if (error) throw error;
      } else {
        // New turfs always start as pending; the database only accepts that status from owners.
        const { data, error } = await supabase
          .from("turfs")
          .insert({ ...payload, owner_id: user.id, status: "pending" })
          .select("id")
          .single();
        if (error) throw error;
        turfId = data.id;
        createdNow = true;
      }
      let photoProblem = "";
      const added: string[] = [];
      for (const file of newFiles) {
        try {
          added.push(await uploadTurfPhoto(turfId, file));
        } catch (error) {
          photoProblem = friendlyError(error);
          break;
        }
      }
      const nextPhotos = [...photos, ...added];
      if (removedPhotos.length) {
        await Promise.all(removedPhotos.map((url) => removeTurfPhoto(url).catch(() => undefined)));
      }
      const { error: photosError } = await supabase
        .from("turfs")
        .update({ photos: nextPhotos })
        .eq("id", turfId);
      if (photosError) throw photosError;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["owner-turfs"] }),
        queryClient.invalidateQueries({ queryKey: ["turf-detail", turfId] }),
        queryClient.invalidateQueries({ queryKey: ["public-turfs"] }),
      ]);
      toast.success(
        createdNow ? "Turf submitted. It goes live once it is approved." : "Turf saved.",
      );
      if (photoProblem) toast.error(photoProblem);
      await navigate({ to: "/owner/turfs/$id", params: { id: turfId } });
    } catch (error) {
      setMessage(friendlyError(error));
    }
  });

  const toggleAmenity = (amenity: string) => {
    const current = form.getValues("amenities");
    form.setValue(
      "amenities",
      current.includes(amenity)
        ? current.filter((value) => value !== amenity)
        : [...current, amenity],
      { shouldDirty: true },
    );
  };

  const useLocation = () => {
    if (!navigator.geolocation) {
      setMessage("Location is not available in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        form.setValue("latitude", coords.latitude.toFixed(7));
        form.setValue("longitude", coords.longitude.toFixed(7));
        toast.success("Location added.");
      },
      () => setMessage("Location permission was not granted."),
    );
  };

  const movePhoto = (index: number, direction: -1 | 1) => {
    const next = [...photos];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target] ?? "", next[index] ?? ""];
    setPhotos(next);
  };

  const removePhoto = (url: string) => {
    setPhotos((current) => current.filter((photo) => photo !== url));
    setRemovedPhotos((current) => [...current, url]);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-7">
      <Button asChild variant="ghost" size="sm">
        <Link to="/owner/turfs">
          <ArrowLeft aria-hidden="true" />
          My turfs
        </Link>
      </Button>
      <PageTitle
        title={existingTurf ? "Edit turf" : "List a turf"}
        description="Your turf goes live as soon as you save."
      />
      <div className="flex items-center gap-2 text-sm">
        {["Basics", "Amenities", "Photos"].map((label, index) => (
          <span
            key={label}
            className={`flex items-center gap-2 ${index === step ? "font-semibold text-primary" : "text-muted-foreground"}`}
          >
            <span
              className={`flex size-7 items-center justify-center rounded-full border ${index <= step ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
            >
              {index + 1}
            </span>
            {label}
          </span>
        ))}
      </div>

      <form className="space-y-6" onSubmit={(event) => event.preventDefault()}>
        {step === 0 && (
          <section className="space-y-4 border-t border-border pt-5">
            <div className="space-y-2">
              <Label htmlFor="turf-name">Turf name</Label>
              <Input id="turf-name" {...form.register("name")} />
              {form.formState.errors.name && (
                <ErrorText>{form.formState.errors.name.message ?? "Add a turf name."}</ErrorText>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="turf-description">Description</Label>
              <Textarea id="turf-description" rows={4} {...form.register("description")} />
              {form.formState.errors.description && (
                <ErrorText>
                  {form.formState.errors.description.message ?? "Check the description."}
                </ErrorText>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="turf-city">City</Label>
                <Input id="turf-city" {...form.register("city")} />
                {form.formState.errors.city && (
                  <ErrorText>{form.formState.errors.city.message ?? "Add a city."}</ErrorText>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="turf-area">Area or locality</Label>
                <Input id="turf-area" {...form.register("area")} />
                {form.formState.errors.area && (
                  <ErrorText>{form.formState.errors.area.message ?? "Add an area."}</ErrorText>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="turf-address">Full address</Label>
              <Textarea id="turf-address" rows={2} {...form.register("address")} />
              {form.formState.errors.address && (
                <ErrorText>
                  {form.formState.errors.address.message ?? "Add a full address."}
                </ErrorText>
              )}
            </div>
            <div className="flex items-end justify-between gap-3">
              <p className="text-sm font-medium">
                Map coordinates{" "}
                <span className="font-normal text-muted-foreground">(optional)</span>
              </p>
              <Button type="button" variant="outline" size="sm" onClick={useLocation}>
                <MapPin aria-hidden="true" />
                Use my location
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="turf-lat">Latitude</Label>
                <Input id="turf-lat" type="number" step="any" {...form.register("latitude")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="turf-lng">Longitude</Label>
                <Input id="turf-lng" type="number" step="any" {...form.register("longitude")} />
              </div>
            </div>
          </section>
        )}
        {step === 1 && (
          <section className="space-y-4 border-t border-border pt-5">
            <h2 className="text-lg font-semibold">Amenities</h2>
            <div className="flex flex-wrap gap-2">
              {TURF_AMENITIES.map((amenity) => {
                const selected = form.watch("amenities").includes(amenity);
                return (
                  <Button
                    key={amenity}
                    type="button"
                    variant={selected ? "default" : "outline"}
                    size="sm"
                    aria-pressed={selected}
                    onClick={() => toggleAmenity(amenity)}
                  >
                    {amenity}
                  </Button>
                );
              })}
            </div>
          </section>
        )}
        {step === 2 && (
          <section className="space-y-4 border-t border-border pt-5">
            <div>
              <h2 className="text-lg font-semibold">Photos</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Add up to eight turf photos. The first photo is the cover.
              </p>
            </div>
            <Label
              htmlFor="turf-photos"
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-5 py-8 text-center hover:bg-accent"
            >
              <ImagePlus className="size-7 text-primary" aria-hidden="true" />
              <span className="font-medium">Choose photos</span>
              <span className="text-xs text-muted-foreground">JPG, PNG, or WebP</span>
            </Label>
            <Input
              id="turf-photos"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              onChange={(event) => choosePhotos(event.target.files)}
            />
            {photos.map((photo, index) => (
              <div
                key={photo}
                className="flex items-center gap-3 rounded-lg border border-border p-2"
              >
                <img
                  src={photo}
                  alt={`Turf photo ${index + 1}`}
                  className="size-16 rounded-md object-cover"
                />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {index === 0 ? "Cover photo" : `Photo ${index + 1}`}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Move photo up"
                  disabled={index === 0}
                  onClick={() => movePhoto(index, -1)}
                >
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Move photo down"
                  disabled={index === photos.length - 1}
                  onClick={() => movePhoto(index, 1)}
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove photo"
                  onClick={() => removePhoto(photo)}
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
            ))}
            {newFiles.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className="flex items-center gap-3 rounded-lg border border-border p-3"
              >
                <ImagePlus className="size-5 text-primary" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove selected photo"
                  onClick={() =>
                    setNewFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))
                  }
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              Photo uploads need the workspace’s public photo setting. Your turf can still be saved
              without photos.
            </p>
          </section>
        )}
        {message && <ErrorText>{message}</ErrorText>}
        <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-5">
          <Button
            type="button"
            variant="outline"
            disabled={step === 0 || form.formState.isSubmitting}
            onClick={() => setStep((current) => Math.max(0, current - 1))}
          >
            Back
          </Button>
          {step < 2 ? (
            <Button type="button" onClick={() => void nextStep()}>
              Continue <ArrowRight aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="button"
              disabled={form.formState.isSubmitting}
              onClick={() => void save()}
            >
              {form.formState.isSubmitting ? "Saving…" : "Save and go live"}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

const courtEditorSchema = z.object({
  name: z.string().trim().min(2, "Add a court name."),
  slotMinutes: z.enum(["30", "60", "90", "120"]),
});

export function TurfDetailPage({ id }: { id: string }) {
  const { data: detail } = useSuspenseQuery(turfDetailQueryOptions(id));
  const queryClient = useQueryClient();
  const [addingCourt, setAddingCourt] = useState(false);
  const [sports, setSports] = useState<string[]>([]);
  const form = useForm<{ name: string; slotMinutes: "30" | "60" | "90" | "120" }>({
    resolver: zodResolver(courtEditorSchema),
    defaultValues: { name: "", slotMinutes: "60" },
  });
  if (!detail)
    return (
      <section className="py-10">
        <p>Turf not found.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/owner/turfs">Back to my turfs</Link>
        </Button>
      </section>
    );

  const addCourt = form.handleSubmit(async (values) => {
    const { error } = await supabase.from("courts").insert({
      turf_id: detail.turf.id,
      name: values.name,
      sports,
      slot_minutes: Number(values.slotMinutes),
      is_active: true,
    });
    if (error) {
      toast.error(friendlyError(error));
      return;
    }
    toast.success("Court added.");
    form.reset({ name: "", slotMinutes: "60" });
    setSports([]);
    setAddingCourt(false);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["turf-detail", id] }),
      queryClient.invalidateQueries({ queryKey: ["owner-courts"] }),
    ]);
  });

  return (
    <div className="space-y-7">
      <Button asChild variant="ghost" size="sm">
        <Link to="/owner/turfs">
          <ArrowLeft aria-hidden="true" />
          My turfs
        </Link>
      </Button>
      <PageTitle
        title={detail.turf.name}
        description={`${detail.turf.area ? `${detail.turf.area}, ` : ""}${detail.turf.city} · ${detail.turf.address}`}
        action={
          <Button asChild variant="outline">
            <Link to="/owner/turfs/$id/edit" params={{ id }}>
              <Pencil aria-hidden="true" />
              Edit details
            </Link>
          </Button>
        }
      />
      <Tabs defaultValue="details" className="space-y-5">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="courts">Courts</TabsTrigger>
        </TabsList>
        <TabsContent value="details" className="space-y-6">
          {detail.turf.photos.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {detail.turf.photos.map((photo, index) => (
                <img
                  key={photo}
                  src={photo}
                  alt={`${detail.turf.name} photo ${index + 1}`}
                  className="aspect-[1.7/1] w-full rounded-xl object-cover"
                />
              ))}
            </div>
          )}
          <section className="grid gap-8 border-t border-border pt-5 sm:grid-cols-2">
            <div>
              <h2 className="font-semibold">About this turf</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                {detail.turf.description || "No description added."}
              </p>
            </div>
            <div>
              <h2 className="font-semibold">Amenities</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {detail.turf.amenities.length ? (
                  detail.turf.amenities.map((item) => (
                    <Badge key={item} variant="secondary">
                      {item}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No amenities added.</p>
                )}
              </div>
            </div>
          </section>
        </TabsContent>
        <TabsContent value="courts" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Courts</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Set sports and slot length for each court.
              </p>
            </div>
            <Button variant="outline" onClick={() => setAddingCourt((current) => !current)}>
              <Plus aria-hidden="true" />
              Add court
            </Button>
          </div>
          {addingCourt && (
            <Card className="rounded-2xl p-5 shadow-sm">
              <form className="space-y-4" onSubmit={addCourt}>
                <div className="space-y-2">
                  <Label htmlFor="court-name">Court name</Label>
                  <Input id="court-name" placeholder="Ground A" {...form.register("name")} />
                  {form.formState.errors.name && (
                    <ErrorText>
                      {form.formState.errors.name.message ?? "Add a court name."}
                    </ErrorText>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Slot length</Label>
                  <Select
                    value={form.watch("slotMinutes")}
                    onValueChange={(value) =>
                      form.setValue("slotMinutes", value as "30" | "60" | "90" | "120")
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[30, 60, 90, 120].map((minutes) => (
                        <SelectItem key={minutes} value={String(minutes)}>
                          {minutes} minutes
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">Sports</p>
                  <div className="flex flex-wrap gap-2">
                    {TURF_SPORTS.map((item) => (
                      <Button
                        key={item}
                        type="button"
                        size="sm"
                        variant={sports.includes(item) ? "default" : "outline"}
                        aria-pressed={sports.includes(item)}
                        onClick={() =>
                          setSports((current) =>
                            current.includes(item)
                              ? current.filter((sport) => sport !== item)
                              : [...current, item],
                          )
                        }
                      >
                        {item}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={() => setAddingCourt(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">Save court</Button>
                </div>
              </form>
            </Card>
          )}
          {detail.courts.length ? (
            <div className="divide-y divide-border border-y border-border">
              {detail.courts.map((court) => (
                <div
                  key={court.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-4"
                >
                  <div className="min-w-0">
                    <h3 className="font-semibold">{court.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {court.sports.join(" · ") || "No sports selected"} · {court.slot_minutes} min
                      slots
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={court.is_active}
                      aria-label={`Set ${court.name} active`}
                      onCheckedChange={async (checked) => {
                        const { error } = await supabase
                          .from("courts")
                          .update({ is_active: checked })
                          .eq("id", court.id);
                        if (error) toast.error(friendlyError(error));
                        else await queryClient.invalidateQueries({ queryKey: ["turf-detail", id] });
                      }}
                    />
                    <Button asChild variant="outline" size="sm">
                      <Link to="/owner/courts/$courtId" params={{ courtId: court.id }}>
                        Court setup <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="border-y border-border py-8 text-center text-sm text-muted-foreground">
              Add your first court to set hours and prices.
            </p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

type HourDraft = { day: number; is_open: boolean; open_time: string; close_time: string };
function buildHours(hours: CourtHour[]): HourDraft[] {
  return WEEKDAYS.map((_, day) => {
    const saved = hours.find((item) => item.day_of_week === day);
    return {
      day,
      is_open: saved?.is_open ?? false,
      open_time: saved?.open_time?.slice(0, 5) ?? "06:00",
      close_time: saved?.close_time?.slice(0, 5) ?? "22:00",
    };
  });
}

export function CourtSetupPage({ courtId }: { courtId: string }) {
  const { data } = useSuspenseQuery(courtSetupQueryOptions(courtId));
  const queryClient = useQueryClient();
  const [hours, setHours] = useState<HourDraft[]>(() => buildHours(data?.hours ?? []));
  const [hoursMessage, setHoursMessage] = useState("");
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [ruleLabel, setRuleLabel] = useState("");
  const [startTime, setStartTime] = useState("06:00");
  const [endTime, setEndTime] = useState("16:00");
  const [price, setPrice] = useState("");
  const [priority, setPriority] = useState("0");
  const [ruleMessage, setRuleMessage] = useState("");
  const [previewDate, setPreviewDate] = useState(todayInKolkata());
  const { data: slots = [] } = useQuery({
    ...slotQueryOptions(courtId, previewDate),
    placeholderData: keepPreviousData,
  });

  if (!data) return <p>Court not found.</p>;

  const saveHours = async () => {
    if (
      hours.some(
        (hour) => hour.is_open && !isValidSameDayTimeRange(hour.open_time, hour.close_time),
      )
    ) {
      setHoursMessage(
        "Closing time must be later than opening time. Overnight hours are not supported yet.",
      );
      return;
    }
    setHoursMessage("");
    const { error } = await supabase.from("court_hours").upsert(
      hours.map((hour) => ({
        court_id: courtId,
        day_of_week: hour.day,
        is_open: hour.is_open,
        open_time: hour.is_open ? hour.open_time : null,
        close_time: hour.is_open ? hour.close_time : null,
      })),
      { onConflict: "court_id,day_of_week" },
    );
    if (error) setHoursMessage(friendlyError(error));
    else {
      toast.success("Opening hours saved.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["court-setup", courtId] }),
        queryClient.invalidateQueries({ queryKey: ["court-slots", courtId] }),
      ]);
    }
  };

  const applyPreset = (preset: "offpeak" | "peak" | "weekend") => {
    if (preset === "offpeak") {
      setRuleLabel("Weekday off-peak");
      setDays([1, 2, 3, 4, 5]);
      setStartTime("06:00");
      setEndTime("16:00");
    } else if (preset === "peak") {
      setRuleLabel("Weekday evening peak");
      setDays([1, 2, 3, 4, 5]);
      setStartTime("16:00");
      setEndTime("22:00");
    } else {
      setRuleLabel("Weekend");
      setDays([0, 6]);
      setStartTime("06:00");
      setEndTime("22:00");
    }
  };

  const addRule = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRuleMessage("");
    const amount = Number(price);
    if (
      !ruleLabel.trim() ||
      !days.length ||
      !isValidSameDayTimeRange(startTime, endTime) ||
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      setRuleMessage("Add a label, days, valid same-day times, and a non-negative price.");
      return;
    }
    const { error } = await supabase.from("pricing_rules").insert({
      court_id: courtId,
      label: ruleLabel.trim(),
      days_of_week: days,
      start_time: startTime,
      end_time: endTime,
      price_per_slot: amount,
      priority: Number(priority) || 0,
    });
    if (error) setRuleMessage(friendlyError(error));
    else {
      toast.success("Pricing rule added.");
      setRuleLabel("");
      setPrice("");
      setPriority("0");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["court-setup", courtId] }),
        queryClient.invalidateQueries({ queryKey: ["court-slots", courtId] }),
      ]);
    }
  };

  const deleteRule = async (rule: PricingRule) => {
    const { error } = await supabase.from("pricing_rules").delete().eq("id", rule.id);
    if (error) toast.error(friendlyError(error));
    else {
      toast.success("Pricing rule deleted.");
      await queryClient.invalidateQueries({ queryKey: ["court-setup", courtId] });
    }
  };

  return (
    <div className="space-y-8">
      <Button asChild variant="ghost" size="sm">
        <Link to="/owner/turfs/$id" params={{ id: data.turf.id }}>
          <ArrowLeft aria-hidden="true" />
          {data.turf.name}
        </Link>
      </Button>
      <PageTitle
        title={`Court setup · ${data.court.name}`}
        description="Hours and prices use Kolkata local time."
      />
      <section className="space-y-5 border-t border-border pt-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Opening hours</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Overnight hours are not supported yet.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setHours((current) => current.map((hour) => ({ ...hour, ...current[0] })))
            }
          >
            Copy Sunday to all days
          </Button>
        </div>
        <div className="divide-y divide-border border-y border-border">
          {hours.map((hour, index) => (
            <div
              key={hour.day}
              className="grid items-center gap-3 py-3 sm:grid-cols-[5rem_7rem_1fr_1fr]"
            >
              <span className="font-medium">{WEEKDAYS[hour.day]}</span>
              <div className="flex items-center gap-2">
                <Switch
                  checked={hour.is_open}
                  aria-label={`${WEEKDAYS[hour.day]} open`}
                  onCheckedChange={(checked) =>
                    setHours((current) =>
                      current.map((item, row) =>
                        row === index ? { ...item, is_open: checked } : item,
                      ),
                    )
                  }
                />
                <span className="text-sm text-muted-foreground">
                  {hour.is_open ? "Open" : "Closed"}
                </span>
              </div>
              {hour.is_open ? (
                <>
                  <Input
                    aria-label={`${WEEKDAYS[hour.day]} opens`}
                    type="time"
                    value={hour.open_time}
                    onChange={(event) =>
                      setHours((current) =>
                        current.map((item, row) =>
                          row === index ? { ...item, open_time: event.target.value } : item,
                        ),
                      )
                    }
                  />
                  <Input
                    aria-label={`${WEEKDAYS[hour.day]} closes`}
                    type="time"
                    value={hour.close_time}
                    onChange={(event) =>
                      setHours((current) =>
                        current.map((item, row) =>
                          row === index ? { ...item, close_time: event.target.value } : item,
                        ),
                      )
                    }
                  />
                </>
              ) : (
                <span className="text-sm text-muted-foreground sm:col-span-2">Closed all day</span>
              )}
            </div>
          ))}
        </div>
        {hoursMessage && <ErrorText>{hoursMessage}</ErrorText>}
        <Button onClick={() => void saveHours()}>Save opening hours</Button>
      </section>

      <section className="space-y-5 border-t border-border pt-5">
        <div>
          <h2 className="text-xl font-semibold">Pricing rules</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The highest-priority matching rule wins.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("offpeak")}>
            Weekday off-peak
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("peak")}>
            Weekday evening peak
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("weekend")}>
            Weekend
          </Button>
        </div>
        <div className="divide-y divide-border border-y border-border">
          {data.rules.map((rule) => (
            <div key={rule.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium">{rule.label}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {rule.days_of_week.map((day) => WEEKDAYS[day]).join(", ")} ·{" "}
                  {rule.start_time.slice(0, 5)}–{rule.end_time.slice(0, 5)} · priority{" "}
                  {rule.priority}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold">{formatInr(rule.price_per_slot)}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${rule.label}`}
                  onClick={() => void deleteRule(rule)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </div>
          ))}
          {!data.rules.length && (
            <p className="py-5 text-sm text-muted-foreground">No pricing rules yet.</p>
          )}
        </div>
        <form
          className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2"
          onSubmit={(event) => void addRule(event)}
        >
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="price-label">Label</Label>
            <Input
              id="price-label"
              value={ruleLabel}
              onChange={(event) => setRuleLabel(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Days of week</Label>
            <div className="flex flex-wrap gap-1">
              {WEEKDAYS.map((day, index) => (
                <Button
                  key={day}
                  type="button"
                  variant={days.includes(index) ? "default" : "outline"}
                  size="sm"
                  aria-pressed={days.includes(index)}
                  onClick={() =>
                    setDays((current) =>
                      current.includes(index)
                        ? current.filter((value) => value !== index)
                        : [...current, index],
                    )
                  }
                >
                  {day}
                </Button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="price-start">Start</Label>
              <Input
                id="price-start"
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="price-end">End</Label>
              <Input
                id="price-end"
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="price-amount">Price per slot (₹)</Label>
            <Input
              id="price-amount"
              type="number"
              min="0"
              step="1"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="price-priority">Priority</Label>
            <Input
              id="price-priority"
              type="number"
              step="1"
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
            />
          </div>
          {ruleMessage && (
            <div className="sm:col-span-2">
              <ErrorText>{ruleMessage}</ErrorText>
            </div>
          )}
          <div className="sm:col-span-2">
            <Button type="submit">
              <Plus aria-hidden="true" />
              Add pricing rule
            </Button>
          </div>
        </form>
      </section>

      <section className="space-y-4 border-t border-border pt-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Slot preview</h2>
            <p className="mt-1 text-sm text-muted-foreground">Check prices for a day.</p>
          </div>
          <Input
            aria-label="Preview date"
            type="date"
            className="max-w-48"
            value={previewDate}
            onChange={(event) => setPreviewDate(event.target.value)}
          />
        </div>
        {slots.some((slot) => slot.price === null) && (
          <p role="alert" className="rounded-lg bg-status-held/15 p-3 text-sm text-foreground">
            Some open slots do not have a matching price.
          </p>
        )}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {slots.map((slot) => (
            <div
              key={slot.slot_start}
              className="flex items-center justify-between rounded-lg border border-border p-3 text-sm"
            >
              <span>
                {formatKolkataTime(slot.slot_start)}–{formatKolkataTime(slot.slot_end)}
              </span>
              <span className="font-semibold">
                {slot.price === null ? "No price" : formatInr(slot.price)}
              </span>
            </div>
          ))}
        </div>
        {!slots.length && (
          <p className="text-sm text-muted-foreground">No slots are open on this date.</p>
        )}
      </section>
    </div>
  );
}

const bookingFilters = ["Upcoming", "Today", "Past", "Cancelled"] as const;
type BookingFilter = (typeof bookingFilters)[number];

function BookingCard({ booking }: { booking: OwnerBooking }) {
  const label =
    booking.source === "online"
      ? "Online"
      : booking.source === "walk_in"
        ? "Walk-in"
        : booking.source === "phone"
          ? "Phone"
          : "Other";
  const statusClass =
    booking.status === "held"
      ? "bg-status-held/15 text-foreground"
      : booking.status === "blocked"
        ? "bg-status-manual/10 text-status-manual"
        : booking.status === "confirmed"
          ? "bg-status-online/10 text-status-online"
          : "bg-muted text-muted-foreground";
  return (
    <article className="border-b border-border py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{booking.playerName || "Guest"}</h3>
            <Badge variant="outline">{label}</Badge>
            <Badge className={statusClass}>{booking.status}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatKolkataDate(booking.start_at)} · {formatKolkataTime(booking.start_at)}–
            {formatKolkataTime(booking.end_at)}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {booking.turfName} · {booking.courtName}
          </p>
          {booking.playerPhone && (
            <a
              className="mt-1 inline-block text-sm text-primary"
              href={`tel:${booking.playerPhone}`}
            >
              {booking.playerPhone}
            </a>
          )}
        </div>
        <div className="shrink-0 text-right text-sm">
          <p className="font-semibold">{formatInr(booking.total_amount)}</p>
          <p className="mt-1 text-muted-foreground">Advance {formatInr(booking.advance_paid)}</p>
          <p className="mt-1 text-muted-foreground">
            Due {formatInr(Math.max(booking.total_amount - booking.advance_paid, 0))}
          </p>
        </div>
      </div>
    </article>
  );
}

export function OwnerBookingsPage() {
  const { data: bookings } = useSuspenseQuery(ownerBookingsQueryOptions());
  const { data: turfs } = useSuspenseQuery(ownerTurfsQueryOptions());
  const { data: courts } = useSuspenseQuery(ownerCourtsQueryOptions());
  const [filter, setFilter] = useState<BookingFilter>("Upcoming");
  const [search, setSearch] = useState("");
  const [turfId, setTurfId] = useState("all");
  const [courtId, setCourtId] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const now = Date.now();
  const today = todayInKolkata();
  const filtered = bookings.filter((booking) => {
    const time = new Date(booking.start_at).getTime();
    const localDate = formatKolkataDate(booking.start_at, "yyyy-MM-dd");
    const matchesStatus =
      filter === "Cancelled"
        ? booking.status === "cancelled"
        : filter === "Past"
          ? booking.status !== "cancelled" && time < now
          : filter === "Today"
            ? booking.status !== "cancelled" && localDate === today
            : booking.status !== "cancelled" && time >= now;
    const matchesText =
      !search ||
      `${booking.playerName ?? ""} ${booking.playerPhone ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase());
    return (
      matchesStatus &&
      matchesText &&
      (turfId === "all" || booking.turfId === turfId) &&
      (courtId === "all" || booking.court_id === courtId) &&
      (!fromDate || localDate >= fromDate) &&
      (!toDate || localDate <= toDate)
    );
  });

  return (
    <div className="space-y-6">
      <PageTitle title="Bookings" description="Search and review reservations across your turfs." />
      <div className="flex flex-wrap gap-2">
        {bookingFilters.map((item) => (
          <Button
            key={item}
            variant={filter === item ? "default" : "outline"}
            size="sm"
            aria-pressed={filter === item}
            onClick={() => setFilter(item)}
          >
            {item}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 border-y border-border py-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            className="pl-9"
            aria-label="Search by name or phone"
            placeholder="Name or phone"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Select value={turfId} onValueChange={setTurfId}>
          <SelectTrigger aria-label="Filter by turf">
            <SelectValue placeholder="All turfs" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All turfs</SelectItem>
            {turfs.map((turf) => (
              <SelectItem key={turf.id} value={turf.id}>
                {turf.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={courtId} onValueChange={setCourtId}>
          <SelectTrigger aria-label="Filter by court">
            <SelectValue placeholder="All courts" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All courts</SelectItem>
            {courts.map((court) => (
              <SelectItem key={court.id} value={court.id}>
                {court.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          aria-label="From date"
          type="date"
          value={fromDate}
          onChange={(event) => setFromDate(event.target.value)}
        />
        <Input
          aria-label="To date"
          type="date"
          value={toDate}
          onChange={(event) => setToDate(event.target.value)}
        />
      </div>
      <div>
        {filtered.length ? (
          filtered.map((booking) => <BookingCard key={booking.id} booking={booking} />)
        ) : (
          <p className="border-b border-border py-12 text-center text-sm text-muted-foreground">
            No bookings match these filters.
          </p>
        )}
      </div>
    </div>
  );
}

type BlockForm = {
  source: "walk_in" | "phone" | "other";
  guestName: string;
  guestPhone: string;
  notes: string;
};

export function OwnerCalendarPage() {
  const { data: turfs } = useSuspenseQuery(ownerTurfsQueryOptions());
  const { data: courts } = useSuspenseQuery(ownerCourtsQueryOptions(true));
  const { data: bookings } = useSuspenseQuery({
    ...ownerBookingsQueryOptions(),
    refetchInterval: 30_000,
    refetchOnWindowFocus: "always" as const,
  });
  const queryClient = useQueryClient();
  const [turfId, setTurfId] = useState("");
  const activeTurfId = turfId || turfs[0]?.id || "";
  const availableCourts = courts.filter((court) => court.turf_id === activeTurfId);
  const [courtId, setCourtId] = useState("");
  const activeCourtId = courtId || availableCourts[0]?.id || "none";
  const [date, setDate] = useState(todayInKolkata());
  const [selectedSlot, setSelectedSlot] = useState<null | {
    slot_start: string;
    slot_end: string;
    price: number | null;
  }>(null);
  const [selectedBooking, setSelectedBooking] = useState<OwnerBooking | null>(null);
  const [source, setSource] = useState<BlockForm["source"]>("walk_in");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [extend, setExtend] = useState("1");
  const [sheetMessage, setSheetMessage] = useState("");
  const { data: slots = [] } = useQuery({
    ...slotQueryOptions(activeCourtId, date),
    placeholderData: keepPreviousData,
  });

  const resetSheet = (open: boolean) => {
    if (open) return;
    setSelectedSlot(null);
    setSelectedBooking(null);
    setSheetMessage("");
  };
  const invalidateCalendar = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["court-slots", activeCourtId] }),
      queryClient.invalidateQueries({ queryKey: ["owner-bookings"] }),
      queryClient.invalidateQueries({ queryKey: ["owner-dashboard"] }),
    ]);
  };
  const blockSlot = async () => {
    if (!selectedSlot) return;
    const slotLength =
      availableCourts.find((court) => court.id === activeCourtId)?.slot_minutes ?? 60;
    const count = Math.max(1, Number(extend) || 1);
    const end = new Date(
      new Date(selectedSlot.slot_end).getTime() + (count - 1) * slotLength * 60_000,
    ).toISOString();
    const { error } = await supabase.rpc("owner_block_slot", {
      p_court: activeCourtId,
      p_start: selectedSlot.slot_start,
      p_end: end,
      p_source: source,
      p_guest_name: guestName,
      p_guest_phone: guestPhone,
      p_notes: notes,
    });
    if (error) {
      setSheetMessage(friendlyError(error));
      await invalidateCalendar();
      return;
    }
    toast.success("Slot blocked.");
    resetSheet(false);
    await invalidateCalendar();
  };
  const releaseBlock = async (booking: OwnerBooking) => {
    const { error } = await supabase.rpc("owner_release_block", { p_booking: booking.id });
    if (error) {
      setSheetMessage(friendlyError(error));
      return;
    }
    toast.success("Blocked slot released.");
    resetSheet(false);
    await invalidateCalendar();
  };
  const now = Date.now();

  return (
    <div className="space-y-6">
      <PageTitle
        title="Calendar"
        description="Review availability and manage walk-in or phone slots."
      />
      <div className="grid gap-3 border-y border-border py-4 sm:grid-cols-[1fr_1fr_auto_auto_auto]">
        <Select
          value={activeTurfId}
          onValueChange={(value) => {
            setTurfId(value);
            setCourtId("");
          }}
        >
          <SelectTrigger aria-label="Choose turf">
            <SelectValue placeholder="Choose turf" />
          </SelectTrigger>
          <SelectContent>
            {turfs.map((turf) => (
              <SelectItem key={turf.id} value={turf.id}>
                {turf.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={activeCourtId} onValueChange={setCourtId}>
          <SelectTrigger aria-label="Choose court">
            <SelectValue placeholder="Choose court" />
          </SelectTrigger>
          <SelectContent>
            {availableCourts.map((court) => (
              <SelectItem key={court.id} value={court.id}>
                {court.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous day"
          onClick={() => setDate((current) => shiftKolkataDate(current, -1))}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <Input
          aria-label="Choose date"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Next day"
            onClick={() => setDate((current) => shiftKolkataDate(current, 1))}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
          <Button variant="outline" onClick={() => setDate(todayInKolkata())}>
            Today
          </Button>
        </div>
      </div>
      {!turfs.length ? (
        <section className="border-y border-border py-10 text-center">
          <p className="font-semibold">Add a turf to open its calendar.</p>
          <Button asChild className="mt-4">
            <Link to="/owner/turfs/new">List your first turf</Link>
          </Button>
        </section>
      ) : !availableCourts.length ? (
        <section className="border-y border-border py-10 text-center">
          <p className="font-semibold">No active courts for this turf.</p>
          <Button asChild variant="outline" className="mt-4">
            <Link to="/owner/turfs/$id" params={{ id: activeTurfId }}>
              Set up courts
            </Link>
          </Button>
        </section>
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {slots.map((slot) => {
            const booking = bookings.find(
              (item) =>
                item.court_id === activeCourtId &&
                new Date(item.start_at).getTime() < new Date(slot.slot_end).getTime() &&
                new Date(item.end_at).getTime() > new Date(slot.slot_start).getTime() &&
                item.status !== "cancelled",
            );
            const past = new Date(slot.slot_start).getTime() <= now;
            const manual = booking && (booking.status === "blocked" || booking.source !== "online");
            const held = booking?.status === "held";
            const visual = past
              ? "border-border bg-muted text-status-past"
              : held
                ? "border-status-held/50 bg-status-held/10 text-foreground"
                : manual
                  ? "border-status-manual/50 bg-status-manual/10 text-status-manual"
                  : booking
                    ? "border-status-online/50 bg-status-online/10 text-status-online"
                    : "border-primary/50 bg-primary/5 text-primary";
            const label = past
              ? "Past"
              : held
                ? `Held${booking?.hold_expires_at ? ` · until ${formatKolkataTime(booking.hold_expires_at)}` : ""}`
                : manual
                  ? booking?.playerName || booking?.notes || "Blocked"
                  : booking
                    ? booking.playerName || "Online booking"
                    : "Available";
            return (
              <Button
                key={slot.slot_start}
                variant="outline"
                disabled={past || (!booking && !slot.is_available)}
                className={`grid h-auto min-h-16 w-full grid-cols-[7rem_1fr_auto] items-center justify-start gap-3 rounded-none border-x-0 border-t-0 px-3 py-3 text-left ${visual}`}
                onClick={() => (booking ? setSelectedBooking(booking) : setSelectedSlot(slot))}
              >
                <span className="font-semibold">{formatKolkataTime(slot.slot_start)}</span>
                <span className="min-w-0 truncate">{label}</span>
                <span className="text-xs">
                  {past
                    ? ""
                    : booking
                      ? ""
                      : slot.price === null
                        ? "No price"
                        : formatInr(slot.price)}
                </span>
              </Button>
            );
          })}
          {!slots.length && (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No opening hours are set for this day.
            </p>
          )}
        </div>
      )}

      <Sheet open={Boolean(selectedSlot || selectedBooking)} onOpenChange={resetSheet}>
        <SheetContent
          side="bottom"
          className="max-h-[88vh] overflow-y-auto rounded-t-2xl sm:mx-auto sm:max-w-xl"
        >
          <SheetHeader>
            <SheetTitle>
              {selectedSlot
                ? "Block this slot"
                : selectedBooking?.status === "blocked"
                  ? "Owner block"
                  : selectedBooking?.status === "held"
                    ? "Payment pending"
                    : "Booking details"}
            </SheetTitle>
            <SheetDescription>
              {selectedSlot
                ? `${formatKolkataDate(selectedSlot.slot_start)} · ${formatKolkataTime(selectedSlot.slot_start)}–${formatKolkataTime(selectedSlot.slot_end)}`
                : selectedBooking
                  ? `${formatKolkataDate(selectedBooking.start_at)} · ${formatKolkataTime(selectedBooking.start_at)}–${formatKolkataTime(selectedBooking.end_at)}`
                  : ""}
            </SheetDescription>
          </SheetHeader>
          {selectedSlot && (
            <div className="mt-5 space-y-4">
              <div className="space-y-2">
                <Label>Source</Label>
                <Select
                  value={source}
                  onValueChange={(value) => setSource(value as BlockForm["source"])}
                >
                  <SelectTrigger aria-label="Booking source">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="walk_in">Walk-in</SelectItem>
                    <SelectItem value="phone">Phone</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="guest-name">Guest name</Label>
                  <Input
                    id="guest-name"
                    value={guestName}
                    onChange={(event) => setGuestName(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="guest-phone">Guest phone</Label>
                  <Input
                    id="guest-phone"
                    type="tel"
                    value={guestPhone}
                    onChange={(event) => setGuestPhone(event.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="block-notes">Notes</Label>
                <Textarea
                  id="block-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="extend-slots">Consecutive slots</Label>
                <Input
                  id="extend-slots"
                  type="number"
                  min="1"
                  step="1"
                  value={extend}
                  onChange={(event) => setExtend(event.target.value)}
                />
              </div>
              {sheetMessage && <ErrorText>{sheetMessage}</ErrorText>}
              <Button className="w-full" onClick={() => void blockSlot()}>
                Block slot
              </Button>
            </div>
          )}
          {selectedBooking && (
            <div className="mt-5 space-y-4">
              <p className="text-lg font-semibold">
                {selectedBooking.playerName || selectedBooking.notes || "Guest"}
              </p>
              {selectedBooking.playerPhone && (
                <a className="text-primary" href={`tel:${selectedBooking.playerPhone}`}>
                  {selectedBooking.playerPhone}
                </a>
              )}
              {selectedBooking.status === "confirmed" && (
                <div className="grid grid-cols-3 gap-3 border-y border-border py-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Total</p>
                    <p className="mt-1 font-semibold">{formatInr(selectedBooking.total_amount)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Advance</p>
                    <p className="mt-1 font-semibold">{formatInr(selectedBooking.advance_paid)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Balance</p>
                    <p className="mt-1 font-semibold">
                      {formatInr(
                        Math.max(selectedBooking.total_amount - selectedBooking.advance_paid, 0),
                      )}
                    </p>
                  </div>
                </div>
              )}
              {selectedBooking.status === "blocked" && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => void releaseBlock(selectedBooking)}
                >
                  Release slot
                </Button>
              )}
              {sheetMessage && <ErrorText>{sheetMessage}</ErrorText>}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

export function OwnerProfilePage() {
  const { profile, refresh } = useAuth();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(ownerProfileQueryOptions());
  const form = useForm<{ full_name: string; phone: string }>({
    resolver: zodResolver(
      z.object({ full_name: z.string().trim().min(2), phone: indianPhoneSchema }),
    ),
    defaultValues: { full_name: data.full_name, phone: data.phone ?? "" },
  });
  const [message, setMessage] = useState("");
  const save = form.handleSubmit(async (values) => {
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: values.full_name, phone: values.phone })
      .eq("id", data.id);
    if (error) setMessage(friendlyError(error));
    else {
      setMessage("");
      toast.success("Profile updated.");
      await Promise.all([
        refresh(),
        queryClient.invalidateQueries({ queryKey: ["owner-profile"] }),
      ]);
    }
  });
  return (
    <div className="mx-auto max-w-2xl space-y-7">
      <PageTitle title="Profile" description="Your owner contact details." />
      <form className="space-y-5 border-t border-border pt-5" onSubmit={save}>
        <div className="space-y-2">
          <Label htmlFor="profile-name">Full name</Label>
          <Input id="profile-name" {...form.register("full_name")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="profile-phone">Phone</Label>
          <Input id="profile-phone" type="tel" {...form.register("phone")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="profile-email">Email</Label>
          <Input id="profile-email" value={profile?.email ?? ""} disabled />
        </div>
        {message && <ErrorText>{message}</ErrorText>}
        <Button type="submit" disabled={form.formState.isSubmitting}>
          Save profile
        </Button>
      </form>
    </div>
  );
}
