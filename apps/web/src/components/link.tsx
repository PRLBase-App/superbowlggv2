"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { splitLocalePath, localizePath } from "@/i18n/config";
import { useLinkLocale } from "@/i18n/client";

type Props = ComponentProps<typeof NextLink> & {
  /** Keep the href exactly as given (language switcher, external-locale links). */
  noLocale?: boolean;
};

/** Router-only props of next/link that are not valid on a plain <a>. */
const ROUTER_PROPS = new Set(["prefetch", "replace", "scroll", "shallow", "locale", "onNavigate", "passHref", "legacyBehavior"]);

function anchorProps(props: Record<string, unknown>): ComponentProps<"a"> {
  return Object.fromEntries(Object.entries(props).filter(([key]) => !ROUTER_PROPS.has(key))) as ComponentProps<"a">;
}

/**
 * next/link with language-aware hrefs: translated routes keep the reader's language. A link that changes the
 * language is a full page load so the layout (header, footer, <html lang>) renders in the new language.
 */
export default function Link({ href, noLocale, ...props }: Props) {
  const { linkLocale, pageLocale } = useLinkLocale();
  if (noLocale || typeof href !== "string") return <NextLink href={href} {...props} />;
  const target = localizePath(href, linkLocale);
  const targetLocale = target.startsWith("/") && !target.startsWith("//") ? splitLocalePath(target.split(/[?#]/, 1)[0]!).locale : pageLocale;
  if (targetLocale !== pageLocale) {
    return <a href={target} {...anchorProps(props)} />;
  }
  return <NextLink href={target} {...props} />;
}
