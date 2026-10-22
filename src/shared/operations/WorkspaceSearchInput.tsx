import React from "react";
import { Search } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "../ui/shadcn/input-group";
import { cn } from "../ui/utils";

export default function SearchInput(props: React.ComponentProps<typeof InputGroupInput>) {
  return <InputGroup className="h-9 min-w-[180px] flex-1 sm:max-w-xs"><InputGroupAddon><Search /></InputGroupAddon><InputGroupInput type="search" {...props} className={cn("text-xs", props.className)} /></InputGroup>;
}
