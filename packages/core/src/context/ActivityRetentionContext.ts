import { createContext } from 'solid-js';

/** Scope retained-page queries to one Shell. Only an unambiguous main stack can opt in. */
export const ActivityRetentionContext = createContext<Set<(id: string) => boolean>>();
