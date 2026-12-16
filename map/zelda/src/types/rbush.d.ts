declare module 'rbush' {
  export interface BBox {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  }

  export default class RBush<T> {
    constructor(maxEntries?: number);
    load(items: T[]): this;
    insert(item: T): this;
    clear(): this;
    all(): T[];
    search(bbox: BBox): T[];
    collides(bbox: BBox): boolean;
    toBBox(item: T): BBox;
    compareMinX(a: T, b: T): number;
    compareMinY(a: T, b: T): number;
  }
}
