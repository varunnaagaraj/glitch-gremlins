import {
  MessageSquare,
  MousePointer2,
  Search,
  Heart,
  PanelsTopLeft,
  CloudOff,
  Radio,
  LayoutDashboard,
} from 'lucide-react';
const icons = [
  MessageSquare,
  MousePointer2,
  Search,
  Heart,
  PanelsTopLeft,
  CloudOff,
  Radio,
  LayoutDashboard,
];
export function ChapterIcon({
  number,
  size = 23,
  strokeWidth = 1.7,
}: {
  number: number;
  size?: number;
  strokeWidth?: number;
}) {
  const Icon = icons[number - 1] ?? MessageSquare;
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
}
