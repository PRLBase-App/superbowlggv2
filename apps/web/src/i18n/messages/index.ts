import type { Locale } from "../config";
import { de } from "./de";
import { en, type MessageKey, type Messages } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { pt } from "./pt";

export type { MessageKey, Messages };
export const MESSAGES: Record<Locale, Messages> = { en, es, pt, fr, de };
