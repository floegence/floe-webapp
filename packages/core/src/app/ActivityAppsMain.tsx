import { ActivityRetentionContext } from '../context/ActivityRetentionContext';
import { createMemo, onCleanup, untrack, useContext, type Accessor } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import { useLayout } from '../context/LayoutContext';
import { useOptionalComponentRegistry, type FloeComponent } from '../context/ComponentRegistry';
import { KeepAliveStack, type KeepAliveStackProps, type KeepAliveView } from '../components/layout/KeepAliveStack';

export interface ActivityAppsMainProps<TProtocol = unknown> {
  class?: string;

  /** Override the active id (default: LayoutContext.sidebarActiveTab). */
  activeId?: Accessor<string>;

  /**
   * Explicit view list (advanced).
   * When provided, the registry is not required.
   */
  views?: KeepAliveView[];

  /**
   * Registry-driven filter (default: sidebar.fullScreen === true OR sidebar.renderIn === 'main').
   * Only used when `views` is not provided.
   */
  include?: (component: FloeComponent<TProtocol>) => boolean;

  /** Forwarded to KeepAliveStack (default: true). */
  lazyMount?: KeepAliveStackProps['lazyMount'];

  /** Forwarded to KeepAliveStack (default: true). */
  keepMounted?: KeepAliveStackProps['keepMounted'];

  /** Forwarded to KeepAliveStack (default: sync). */
  activationMode?: KeepAliveStackProps['activationMode'];

  /** Target-local loading UI; leaves shell navigation available while a lazy page resolves. */
  renderFallback?: KeepAliveStackProps['renderFallback'];

  /** Target-local error UI; the host chooses recovery without discarding other views. */
  renderError?: KeepAliveStackProps['renderError'];
}

function defaultInclude<TProtocol>(component: FloeComponent<TProtocol>): boolean {
  return component.sidebar?.fullScreen === true || component.sidebar?.renderIn === 'main';
}

export function ActivityAppsMain<TProtocol = unknown>(props: ActivityAppsMainProps<TProtocol>) {
  const layout = useLayout();
  const retained = useContext(ActivityRetentionContext);
  const registry = useOptionalComponentRegistry<TProtocol>();

  const hasExplicitViews = untrack(() => Boolean(props.views));
  if (!hasExplicitViews && !registry) {
    throw new Error('ActivityAppsMain requires ComponentRegistryProvider when `views` is not provided.');
  }

  const activeId = () => (props.activeId ? props.activeId() : layout.sidebarActiveTab());

  const viewsFromRegistry = createMemo<KeepAliveView[]>(() => {
    if (!registry) return [];
    const shouldInclude = props.include ?? defaultInclude<TProtocol>;

    return registry
      .sidebarItems()
      .filter((c) => shouldInclude(c))
      .map((c) => ({
        id: c.id,
        render: () => <Dynamic component={c.component} />,
      }));
  });

  const views = () => props.views ?? viewsFromRegistry();

  return (
    <KeepAliveStack
      views={views()}
      onRetainedViews={has => {
        retained?.add(has);
        onCleanup(() => retained?.delete(has));
      }}
      activeId={activeId()}
      lazyMount={props.lazyMount}
      keepMounted={props.keepMounted}
      activationMode={props.activationMode}
      renderFallback={props.renderFallback}
      renderError={props.renderError}
      class={props.class}
    />
  );
}
