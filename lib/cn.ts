import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** Custom text-style utilities from globals.css; tell tailwind-merge they are font sizes, not colours. */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display",
            "h1",
            "h2",
            "section",
            "body",
            "body-medium",
            "label",
            "label-sm",
            "caption",
            "eyebrow",
          ],
        },
      ],
    },
  },
});

/** Merge class names, letting later Tailwind utilities win. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
