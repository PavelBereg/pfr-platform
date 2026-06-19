"use client";

import * as AvatarPrimitive from "@radix-ui/react-avatar";

export function Avatar({
  fullName,
  className
}: {
  fullName: string;
  className?: string;
}) {
  const initials = fullName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <AvatarPrimitive.Root
      className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary text-sm font-semibold text-white ${className ?? ""}`}
    >
      <AvatarPrimitive.Fallback>{initials}</AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
