export function getProductImageSource(product: {
  image_path?: string | null;
  image_url?: string | null;
}): string | null {
  for (const source of [product.image_path, product.image_url]) {
    if (!source) continue;

    try {
      const { pathname } = new URL(source, "http://localhost");
      if (pathname.startsWith("/uploads/products/")) return pathname;
    } catch {
      // Try the other image field when a legacy value is invalid.
    }
  }

  return null;
}
