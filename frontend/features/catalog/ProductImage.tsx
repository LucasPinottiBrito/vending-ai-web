"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";

import { CatalogItem } from "./CatalogClient";
import { getProductImageSource } from "./productImageSource";

function ProductImagePlaceholder() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 bg-muted text-muted-foreground">
      <div className="flex size-12 items-center justify-center rounded-full bg-background">
        <ImageOff className="h-5 w-5" />
      </div>
      <span className="text-xs font-medium">Imagem indisponivel</span>
    </div>
  );
}

export function ProductImage({ item }: { item: CatalogItem }) {
  const [hasError, setHasError] = useState(false);
  const imageUrl = getProductImageSource(item);

  if (!imageUrl || hasError) {
    return <ProductImagePlaceholder />;
  }

  return (
    <Image
      src={imageUrl}
      alt={item.product_name}
      fill
      unoptimized
      sizes="(max-width: 768px) 50vw, 240px"
      className="object-cover transition-transform hover:scale-105"
      onError={() => setHasError(true)}
    />
  );
}
