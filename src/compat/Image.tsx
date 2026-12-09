import React from "react";

export interface ImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src: string | { src: string };
  alt: string;
  fill?: boolean;
  priority?: boolean;
  unoptimized?: boolean;
  quality?: number;
  sizes?: string;
}

const Image: React.FC<ImageProps> = ({
  src,
  alt,
  fill,
  priority,
  unoptimized: _unoptimized,
  quality: _quality,
  sizes,
  className = "",
  style,
  ...rest
}) => {
  const resolvedSrc = typeof src === "string" ? src : src?.src || "";
  const fillStyle: React.CSSProperties = fill
    ? {
        position: "absolute",
        height: "100%",
        width: "100%",
        inset: 0,
      }
    : {};

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      sizes={sizes}
      loading={priority ? "eager" : "lazy"}
      className={className}
      style={{ ...fillStyle, ...style }}
      {...rest}
    />
  );
};

export default Image;
