import { useSyncExternalStore } from "react";

// Estado mínimo observable: evita una dependencia y permite suscribirse solo a lo que se usa
export class Observable<T> {
  private readonly listeners = new Set<() => void>();
  private value: T;

  constructor(initial: T) {
    this.value = initial;
  }

  readonly get = (): T => this.value;

  readonly set = (next: T): void => {
    if (Object.is(next, this.value)) return;
    this.value = next;
    this.listeners.forEach((listener) => listener());
  };

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

export function useObservable<T, R = T>(source: Observable<T>, select?: (value: T) => R): R {
  return useSyncExternalStore(source.subscribe, () => (select ? select(source.get()) : (source.get() as unknown as R)));
}
