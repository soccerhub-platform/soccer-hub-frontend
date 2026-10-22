import React from "react";
import logoUrl from "../../../favicon.svg";
import { cn } from "./utils";

interface BrandMarkProps {
  className?: string;
  compact?: boolean;
}

/** The same vector mark is used by the app, browser icon and startup screen. */
const BrandMark: React.FC<BrandMarkProps> = ({ className, compact = false }) => (
  <img
    src={logoUrl}
    alt=""
    aria-hidden="true"
    width={compact ? 36 : 44}
    height={compact ? 36 : 44}
    draggable={false}
    className={cn("brand-mark inline-block shrink-0", compact ? "size-9" : "size-11", className)}
  />
);

export default BrandMark;
