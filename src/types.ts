export interface Event {
  /** The node that originated this event, 0..4. */
  nodeId: number;
  /**
   * Full vector clock of the originating node at the moment it
   * emitted this event. Fixed length 5 (one entry per node).
   */
  vectorClock: number[];
  op: 'add' | 'sub';
  value: number;
}
