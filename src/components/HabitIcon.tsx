"use client";

import { createElement } from "react";
import { getHabitIconComponent } from "@/lib/habitIcons";

interface HabitIconProps {
  iconId?: string;
  name?: string;
  category?: string;
  className?: string;
}

export default function HabitIcon({
  iconId,
  name,
  category,
  className = "w-4 h-4",
}: HabitIconProps) {
  const IconComp = getHabitIconComponent(iconId, name, category);
  return createElement(IconComp, { className, "aria-hidden": true });
}
