"use client";

import Image from "next/image";
import { useState } from "react";

export function PlayerPortrait({ name, src, team }: { name: string; src: string | null; team: string | null }) {
  const [failed, setFailed] = useState(false);
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-brand-surface2 sm:h-36 sm:w-36">
    {src && !failed ? <Image src={src} alt={`${name} headshot`} width={144} height={144} className="h-full w-full object-cover" onError={() => setFailed(true)} priority />
      : <span role="img" aria-label={`No headshot available for ${name}`} className="text-center"><span className="block font-display text-3xl font-bold text-brand-primary">{initials || "NFL"}</span>{team ? <span className="text-xs text-brand-muted">{team}</span> : null}</span>}
  </div>;
}
