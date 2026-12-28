import { useState } from "react";

import { cn } from "@/lib/utils";

type ProductGalleryProps = {
  images: string[];
  title: string;
};

// Big image + clickable thumbnails. Which image is selected is UI state
// (useState), not server state, so it does not belong in TanStack Query.
export function ProductGallery({ images, title }: ProductGalleryProps) {
  const [selected, setSelected] = useState(0);
  const current = images[selected] ?? images[0];

  if (!current) {
    return <div className="aspect-square rounded-lg bg-muted" />;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="aspect-square overflow-hidden rounded-lg bg-muted">
        <img
          src={current}
          alt={title}
          width={600}
          height={600}
          className="size-full object-contain"
        />
      </div>

      {images.length > 1 && (
        <div className="flex gap-2">
          {images.map((image, i) => (
            <button
              key={image}
              type="button"
              onClick={() => setSelected(i)}
              aria-label={`Show image ${i + 1}`}
              aria-pressed={i === selected}
              className={cn(
                "size-16 overflow-hidden rounded-md border-2",
                i === selected ? "border-primary" : "border-transparent",
              )}
            >
              <img
                src={image}
                alt=""
                width={64}
                height={64}
                className="size-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
