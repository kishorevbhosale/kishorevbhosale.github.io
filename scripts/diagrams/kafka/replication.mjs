import { C, flow, grid, heading, note } from '../flow.mjs';
import { T, text } from '../lib.mjs';
import { cellX, line, log } from './_kit.mjs';

export default {
  'rep-isr'() {
    const s = { size: 14, subSize: 11.5 };
    return flow({
      title: 'Leader, followers and the in-sync replica set',
      desc: 'The producer writes partition P0 to its leader on broker 1. Followers on brokers 2 and 3 pull data from the leader. Broker 2 is fully caught up and is in the ISR; broker 3 is lagging and has been removed from the ISR. Consumers read from the leader only up to the high watermark, which is data copied to every ISR member.',
      colW: 150,
      rowH: 64,
      gapX: 24,
      gapY: 26,
      bottom: 64,
      nodes: {
        p: { c: 0, r: 1, label: 'Producer', sub: 'acks=all', tone: 'client', ...s },
        l: { c: 1, r: 1, label: 'Leader', sub: 'Broker 1 · P0\noffsets 0–105', tone: 'green', ...s },
        f1: { c: 2, r: 0, label: 'Follower', sub: 'Broker 2 · 0–105\nin ISR ✓', tone: 'blue', ...s },
        f2: { c: 2, r: 2, label: 'Follower', sub: 'Broker 3 · 0–80\nlagging → out of ISR', tone: 'bad', ...s },
        c: { c: 3, r: 1, label: 'Consumer', sub: 'reads up to the\nhigh watermark', tone: 'service', ...s },
      },
      edges: [
        ['p', 'l'],
        ['f1', 'l', { from: 'l', to: 't', label: 'fetch' }],
        ['f2', 'l', { from: 'l', to: 'b', label: 'fetch (slow)', dashed: true, color: C.red }],
        ['l', 'c'],
      ],
      extra: (p) => [
        note(20, p.f2.b + 30, 'ISR = replicas caught up within replica.lag.time.max.ms (30 s). acks=all waits for every ISR member.', { size: 13, weight: 600 }),
        note(20, p.f2.b + 52, 'min.insync.replicas=2 → if the ISR shrinks below 2, writes with acks=all fail instead of risking loss.', { size: 13, weight: 600, fill: C.violet }),
      ],
    });
  },

  'rep-acks'() {
    const g = grid(
      [
        ['acks', 'Producer waits for', 'Latency', 'Risk of data loss', 'Use for'],
        [{ text: '0', tone: 'rose', bold: true }, 'nothing (fire and forget)', 'lowest', 'High: lost if the broker never got it', 'metrics you can lose'],
        [{ text: '1', tone: 'amber', bold: true }, 'leader wrote it', 'low', 'Lost if the leader dies before followers copy it', 'logs, clickstream'],
        [{ text: 'all (-1)', tone: 'green', bold: true }, 'every in-sync replica', 'a few ms more', 'None while ≥ min.insync.replicas are alive', 'orders, payments (default)'],
      ],
      { x: 10, y: 10, colW: [80, 170, 90, 200, 140], rowH: [38, 52], size: 12.5 },
    );
    const y = g.bottom + 28;
    return {
      w: 700,
      h: y + 38,
      title: 'Producer acks: latency vs durability',
      desc: 'acks=0 waits for nothing and can lose data. acks=1 waits for the leader only and loses data if the leader fails before replication. acks=all waits for every in-sync replica and loses nothing while at least min.insync.replicas are alive; it is the default since Kafka 3.0.',
      body: [
        g.body,
        note(10, y, 'Golden config: replication.factor=3 + min.insync.replicas=2 + acks=all', { size: 13.5, weight: 700, fill: C.green }),
        note(10, y + 22, '→ survives one broker failure with zero data loss, and writes keep working.', { size: 13, weight: 600 }),
      ],
    };
  },

  'rep-hw'() {
    const out = [];
    out.push(heading(20, 26, 'HIGH WATERMARK (HW) = HIGHEST OFFSET COPIED TO ALL IN-SYNC REPLICAS', { color: '#334155' }));
    const lx = 170;
    const W = 38;
    const G = 6;
    const rows = [
      ['Leader (B1)', 60, 10, 'green'],
      ['Follower (B2)', 108, 10, 'blue'],
      ['Follower (B3)', 156, 7, 'blue'],
    ];
    rows.forEach(([name, y, n, tone]) => {
      out.push(log(lx, y, n, { w: W, gap: G, tone }));
      out.push(text(lx - 14, y + 15, name, { size: 13, weight: 700, fill: T[tone].text, anchor: 'end' }));
      out.push(text(cellX(lx, n, W, G) + 10, y + 15, `LEO ${n}`, { size: 12, weight: 700, fill: C.muted, anchor: 'start' }));
    });
    const hx = cellX(lx, 7, W, G) - G / 2;
    out.push(line(hx, 48, hx, 200, { color: C.violet, width: 2.5, dashed: true }));
    out.push(text(hx, 218, 'HW = 7', { size: 13, weight: 800, fill: C.violet }));
    out.push(text((lx + hx) / 2, 218, 'visible to consumers (0–6)', { size: 12, weight: 650, fill: C.green }));
    out.push(text(hx + 110, 218, 'not yet committed (7–9)', { size: 12, weight: 650, fill: C.red }));
    out.push(note(20, 252, 'LEO (log end offset) = next offset a replica will write. HW = smallest LEO across the ISR.', { size: 13, weight: 600 }));
    out.push(note(20, 274, 'Consumers only read below the HW, so they never see data that could vanish in a leader failover.', { size: 13, weight: 600, fill: C.violet }));
    return {
      w: 700,
      h: 292,
      title: 'High watermark and log end offset',
      desc: 'The leader and first follower have offsets 0 to 9, so their log end offset is 10. The second follower has offsets 0 to 6, log end offset 7. The high watermark is the smallest log end offset in the ISR, 7. Consumers can read offsets 0 to 6; offsets 7 to 9 are not yet committed.',
      body: out,
    };
  },

  'rep-failover'() {
    const s = { size: 14, subSize: 11.5 };
    return flow({
      title: 'Leader failover in four steps',
      desc: 'Broker 1, the leader of P0, crashes. The controller notices missed heartbeats, picks a new leader from the ISR, broker 2, and bumps the leader epoch. Clients refresh metadata and continue writing to broker 2. When broker 1 returns it truncates any uncommitted tail, rejoins as a follower and catches up.',
      colW: 150,
      rowH: 84,
      gapX: 26,
      bottom: 54,
      nodes: {
        a: { c: 0, r: 0, label: '1 · Leader dies', sub: 'Broker 1 (P0 leader) crashes', tone: 'bad', ...s },
        b: { c: 1, r: 0, label: '2 · Controller acts', sub: 'misses heartbeats, picks Broker 2 from the ISR', tone: 'amber', ...s },
        c: { c: 2, r: 0, label: '3 · Clients follow', sub: 'refresh metadata, retry to the new leader', tone: 'blue', ...s },
        d: { c: 3, r: 0, label: '4 · Old leader returns', sub: 'truncates its tail, rejoins as follower', tone: 'green', ...s },
      },
      edges: [
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'd'],
      ],
      extra: (p) => [
        note(20, p.b.b + 28, 'unclean.leader.election.enable=false (default): never elect an out-of-sync replica → no silent data loss,', { size: 13, weight: 600 }),
        note(20, p.b.b + 48, 'but the partition stays offline if no ISR member is alive. Availability vs consistency, your choice.', { size: 13, weight: 600, fill: C.violet }),
      ],
    });
  },
};
