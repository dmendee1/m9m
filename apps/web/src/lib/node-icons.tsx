import {
  Globe,
  GitBranch,
  Code2,
  Webhook,
  Clock,
  Database,
  Mail,
  Filter,
  Repeat,
  Zap,
  Play,
  Terminal,
  Box,
  type LucideIcon,
} from 'lucide-react';

// Map the kebab-case icon names used in node definitions to lucide components.
const ICON_MAP: Record<string, LucideIcon> = {
  globe: Globe,
  'git-branch': GitBranch,
  code: Code2,
  webhook: Webhook,
  clock: Clock,
  database: Database,
  mail: Mail,
  filter: Filter,
  repeat: Repeat,
  zap: Zap,
  play: Play,
  terminal: Terminal,
};

/** Resolve a node icon name to a lucide component, with a sensible fallback. */
export function nodeIcon(name?: string): LucideIcon {
  return (name && ICON_MAP[name]) || Box;
}
