import { IMAGE_MANIFEST } from '../generated/imageManifest.ts';

export interface ResponsiveImageProps {
  src: string;
  alt: string;
  sizes: string;
  variant?: 'responsive' | 'thumb';
  width?: number;
  height?: number;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  decoding?: 'sync' | 'async' | 'auto';
  className?: string;
  pictureClassName?: string;
  draggable?: boolean;
}

function buildSrcSet(
  slug: string,
  widths: readonly number[],
  ext: string,
  prefix: 'w' | 'thumb-',
): string {
  return widths
    .map((w) => `/images/opt/${slug}/${prefix}${w}.${ext} ${w}w`)
    .join(', ');
}

export function ResponsiveImage({
  src,
  alt,
  sizes,
  variant = 'responsive',
  width,
  height,
  loading = 'lazy',
  fetchPriority,
  decoding = 'async',
  className,
  pictureClassName,
  draggable,
}: ResponsiveImageProps) {
  const entry = IMAGE_MANIFEST[src];

  if (!entry) {
    return (
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding={decoding}
        className={className}
        draggable={draggable}
      />
    );
  }

  if (variant === 'thumb' && entry.thumbWidths && entry.thumbWidths.length > 0) {
    const tWidths = entry.thumbWidths;
    const defaultThumbW = tWidths[0];
    const resolvedW = width ?? 52;
    const resolvedH = height ?? 52;

    return (
      <picture className={pictureClassName}>
        {entry.hasAvif ? (
          <source
            type="image/avif"
            srcSet={buildSrcSet(entry.slug, tWidths, 'avif', 'thumb-')}
            sizes={sizes}
          />
        ) : null}
        <source
          type="image/webp"
          srcSet={buildSrcSet(entry.slug, tWidths, 'webp', 'thumb-')}
          sizes={sizes}
        />
        <img
          src={`/images/opt/${entry.slug}/thumb-${defaultThumbW}.jpg`}
          alt={alt}
          width={resolvedW}
          height={resolvedH}
          loading={loading}
          fetchPriority={fetchPriority}
          decoding={decoding}
          className={className}
          draggable={draggable}
        />
      </picture>
    );
  }

  const resolvedW = width ?? entry.width;
  const resolvedH = height ?? entry.height;

  return (
    <picture className={pictureClassName}>
      {entry.hasAvif ? (
        <source
          type="image/avif"
          srcSet={buildSrcSet(entry.slug, entry.widths, 'avif', 'w')}
          sizes={sizes}
        />
      ) : null}
      <source
        type="image/webp"
        srcSet={buildSrcSet(entry.slug, entry.widths, 'webp', 'w')}
        sizes={sizes}
      />
      <img
        src={src}
        alt={alt}
        width={resolvedW}
        height={resolvedH}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding={decoding}
        className={className}
        draggable={draggable}
      />
    </picture>
  );
}
