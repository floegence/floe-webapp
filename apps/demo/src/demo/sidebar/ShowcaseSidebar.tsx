import { For, Show, createMemo, createSignal } from 'solid-js';
import {
  SidebarContent,
  SidebarItem,
  SidebarItemList,
  SidebarSection,
} from '@floegence/floe-webapp-core/layout';
import { Input } from '@floegence/floe-webapp-core/ui';
import {
  Bookmark,
  FileCode,
  Grid3x3,
  Home,
  Search,
  Sparkles,
} from '@floegence/floe-webapp-core/icons';
import {
  COMPONENT_GROUPS,
  START_PAGES,
  SHOWCASE_COMPONENTS,
  type ShowcaseEntry,
  type ShowcaseGroup,
} from '../showcaseCatalog';

export interface ShowcaseSidebarProps {
  activeSection: string;
  onSelectSection: (id: string) => void;
  onOpenFile: (id: string) => void;
}

/* The demo's navigation. It serves a product tour rather than a file tree, so
 * it is laid out in three bands: who this is, where to start, and what is in
 * the box. The catalog is thirty-one pages, which is too many to scan as one
 * list, so it stays grouped and gains a filter that searches labels,
 * descriptions and group names. */

const startIcons = { home: Home, scenarios: Sparkles, overview: Grid3x3 };
const START_ITEMS = START_PAGES.map(entry => ({ ...entry, icon: startIcons[entry.id as keyof typeof startIcons] }));

const SOURCE_ITEMS = [
  { file: 'core.shell', label: 'Shell.tsx', icon: FileCode },
  { file: 'core.command-palette', label: 'CommandPalette.tsx', icon: FileCode },
  { file: 'docs.getting-started', label: 'Getting started', icon: Bookmark },
] as const;

export function ShowcaseSidebar(props: ShowcaseSidebarProps) {
  const [query, setQuery] = createSignal('');

  const matches = (item: ShowcaseEntry, groupLabel: string, needle: string) =>
    item.label.toLowerCase().includes(needle) ||
    item.description.toLowerCase().includes(needle) ||
    groupLabel.toLowerCase().includes(needle);

  const groups = createMemo<ShowcaseGroup[]>(() => {
    const needle = query().trim().toLowerCase();
    if (!needle) return COMPONENT_GROUPS;
    return COMPONENT_GROUPS.map((group) => ({
      label: group.label,
      items: group.items.filter((item) => matches(item, group.label, needle)),
    })).filter((group) => group.items.length > 0);
  });

  return (
    <div class="flex h-full min-h-0 flex-col">
      {/* Identity: the top bar already carries the brand mark, so this band
       * names the product in type only. Two marks side by side read as two
       * products. */}
      <div class="flex shrink-0 items-center justify-between gap-2 px-5 pt-5 pb-1.5">
        <div class="truncate text-[length:var(--floe-type-heading-sm)] font-semibold tracking-tight">Floe Webapp</div>
        <span class="text-caption text-[var(--floe-ink-quiet)]">{SHOWCASE_COMPONENTS.length} components</span>
      </div>

      <div class="min-h-0 flex-1 overflow-auto overscroll-contain scroll-pt-14">
        <SidebarContent>
          {/* Orientation: three destinations, not components. */}
          <SidebarItemList>
            <For each={START_ITEMS}>
              {(item) => (
                <SidebarItem
                  active={props.activeSection === item.id}
                  icon={<item.icon class="h-4 w-4" />}
                  onClick={() => props.onSelectSection(item.id)}
                >
                  {item.label}
                </SidebarItem>
              )}
            </For>
          </SidebarItemList>

          <div class="sticky top-0 z-10 bg-sidebar py-1">
            <Input
              size="sm"
              type="search"
              placeholder="Find a component"
              aria-label="Find a component"
              leftIcon={<Search class="h-3.5 w-3.5" />}
              value={query()}
              onInput={(event) => setQuery(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.isComposing || event.key !== 'Enter' || !query().trim()) return;
                const match = groups()[0]?.items[0];
                if (match) props.onSelectSection(match.id);
              }}
            />
          </div>

          <For each={groups()}>
            {(group) => (
              <SidebarSection
                title={group.label}
                actions={
                  <span class="text-caption font-normal tracking-normal text-[var(--floe-ink-quiet)]">
                    {group.items.length}
                  </span>
                }
              >
                <SidebarItemList>
                  <For each={group.items}>
                    {(item) => (
                      <SidebarItem
                        active={props.activeSection === item.id}
                        onClick={() => props.onSelectSection(item.id)}
                      >
                        {item.label}
                      </SidebarItem>
                    )}
                  </For>
                </SidebarItemList>
              </SidebarSection>
            )}
          </For>

          <Show when={query().trim() && groups().length === 0}>
            <p role="status" class="px-2.5 py-4 text-xs leading-relaxed text-[var(--floe-ink-quiet)] [overflow-wrap:anywhere]">
              No component matches “{query().trim()}”. Try a group name, such as Inputs or Overlays.
            </p>
          </Show>

          {/* Source: the three files a reader asks for next. Rows, not buttons,
              so the panel keeps one navigation language. */}
          <div class="border-t border-[var(--floe-line-quiet)] pt-3">
            <SidebarSection title="Source">
              <SidebarItemList>
                <For each={SOURCE_ITEMS}>
                  {(item) => (
                    <SidebarItem
                      icon={<item.icon class="h-4 w-4" />}
                      onClick={() => props.onOpenFile(item.file)}
                    >
                      {item.label}
                    </SidebarItem>
                  )}
                </For>
              </SidebarItemList>
            </SidebarSection>
          </div>
        </SidebarContent>
      </div>
    </div>
  );
}
