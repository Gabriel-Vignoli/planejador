"use client";

import clsx from "clsx";
import { Ellipsis, type LucideIcon } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { IconButton } from "./button";

export type MenuItem = {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
};

export function RowMenu({
  label,
  items,
}: {
  label: string;
  items: (MenuItem | false | null | undefined)[];
}) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <IconButton
          label={`Opções de ${label}`}
          icon={Ellipsis}
          size="sm"
          variant="quiet"
          className="-my-0.5"
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          collisionPadding={12}
          className="z-30 min-w-44 origin-(--radix-dropdown-menu-content-transform-origin) animate-[fade_.15s] rounded-2xl bg-paper p-1.5 shadow-float"
        >
          {items.map(
            (item) =>
              item && (
                <DropdownMenu.Item
                  key={item.label}
                  onSelect={item.onSelect}
                  className={clsx(
                    "flex h-10 cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-sm outline-none data-highlighted:bg-well",
                    item.danger && "text-alert",
                  )}
                >
                  <item.icon size={16} strokeWidth={1.75} aria-hidden />
                  {item.label}
                </DropdownMenu.Item>
              ),
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
