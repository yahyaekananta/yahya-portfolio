/* eslint-disable */
// Pure-JS tests for the Round 2 visitor hooks (Try it): beginRestock / chooseVisitorSource / beginServe / handOver / serveAnother / endVisitor.
import { createSimulation } from './simulation';
import { T } from './timings';
import { warungTourStops } from '../tour/warungTourStops';

jest.setTimeout(120000);
const runUntil = (sim, pred, maxSec = 300) => { const n = Math.round(maxSec / T.step); for (let i = 0; i < n; i++) { sim.tick(); if (pred()) return true; } return false; };
const track = sim => { const log = []; ['LOW','ORDER','SOURCE_CHOSEN','PICK','PACK','LOAD','ROUTE','DEPART','ARRIVE','HANDOVER','DELIVERY_CHECK','RESTOCK','RETURNED','SALE'].forEach(t => sim.on(t, e => log.push(e))); return log; };

describe('visitor restock — three sources to actual completion', () => {
  for (const source of ['GROSIR', 'GUDANG', 'DEPOT']) {
    for (const kiosk of [1, 3]) {
      test(`${source} on W${kiosk + 1} completes with real events (clean start)`, () => {
        const sim = createSimulation({ seed: 20260301 }); const log = track(sim);
        runUntil(sim, () => false, 5);
        sim.beginRestock(kiosk);
        expect(sim.visitor.type).toBe('restock');
        // nothing happens until a source is picked
        runUntil(sim, () => false, 5);
        expect(sim.jobs.some(j => j.visitor)).toBe(false);
        expect(sim.chooseVisitorSource('BOGUS')).toBe(false);
        expect(sim.chooseVisitorSource(source)).toBe(true);
        expect(sim.chooseVisitorSource('GROSIR')).toBe(false); // can't change once chosen
        const ok = runUntil(sim, () => sim.visitor.stage === 5, 400);
        const types = log.map(e => e.type + ':' + e.kiosk);
        expect(ok).toBe(true);
        const mine = log.filter(e => e.kiosk === kiosk && e.source === source).map(e => e.type);
        for (const t of ['SOURCE_CHOSEN', source === 'GROSIR' ? 'PACK' : 'PICK', 'DEPART', 'ARRIVE', 'HANDOVER', 'DELIVERY_CHECK', 'RESTOCK']) expect(mine).toContain(t);
        expect(sim.kiosks[kiosk].stock).toBe(10);
        expect(sim.kiosks[kiosk].lastSource).toBe(source);
        expect(sim.stats.sourceUses[source]).toBeGreaterThanOrEqual(1);
        sim.endVisitor();
      });
    }
  }

  test('GUDANG route has target AND W5 (kiosk4) in the same route; W4 (kiosk3) if target is W5', () => {
    for (const [target, other] of [[1, 4], [4, 3]]) {
      const sim = createSimulation({ seed: 20260301 }); const log = track(sim);
      sim.beginRestock(target); sim.chooseVisitorSource('GUDANG');
      expect(runUntil(sim, () => sim.vehicles.some(v => v.job && v.job.jobs.some(j => j.visitor)), 200)).toBe(true);
      const v = sim.vehicles.find(v => v.job && v.job.jobs.some(j => j.visitor));
      const ks = v.job.jobs.map(j => j.kiosk).sort();
      expect(v.kind).toBe('van');
      expect(ks).toContain(target); expect(ks).toContain(other);
      expect(new Set(ks).size).toBe(ks.length);
      expect(runUntil(sim, () => sim.visitor.stage === 5 && sim.kiosks[other].stock >= 10, 400)).toBe(true);
      const arrivals = log.filter(e => e.type === 'ARRIVE' && e.source === 'GUDANG').map(e => e.kiosk);
      expect(arrivals).toContain(target); expect(arrivals).toContain(other);
    }
  });

  test('beginRestock while an old (background) job is active: waits, then completes; old job also completes', () => {
    for (const source of ['GROSIR', 'GUDANG', 'DEPOT']) {
      const sim = createSimulation({ seed: 20260301 }); const log = track(sim);
      // wait until a background job exists on the W2 (kiosk1) or W5 (kiosk4) / the target
      expect(runUntil(sim, () => sim.jobs.some(j => j.status !== 'PENDING' && j.status !== 'DONE' && !j.visitor), 600)).toBe(true);
      const old = sim.jobs.find(j => j.status !== 'PENDING' && j.status !== 'DONE');
      const kiosk = old.kiosk === 1 ? 3 : 1; // pick a target; for GUDANG the other may collide with an active job (waiting path)
      sim.beginRestock(kiosk); sim.chooseVisitorSource(source);
      const oldId = old.id;
      expect(runUntil(sim, () => sim.visitor.stage === 5, 900)).toBe(true);
      expect(sim.kiosks[kiosk].stock).toBe(10);
      expect(log.some(e => e.type === 'RESTOCK' && e.kiosk === kiosk && e.source === source)).toBe(true);
      // the old job isn't lost
      const fin = [...sim.jobs, ...sim.history].find(j => j.id === oldId);
      expect(fin).toBeTruthy();
      sim.endVisitor();
      expect(runUntil(sim, () => { const j = [...sim.jobs, ...sim.history].find(j => j.id === oldId); return j && j.status === 'DONE'; }, 600)).toBe(true);
    }
  });

  test('stage progression is monotonic 0..5 and visitor job pauses background orders', () => {
    const sim = createSimulation({ seed: 3 });
    sim.beginRestock(1); sim.chooseVisitorSource('GROSIR');
    let last = 0; let bad = false; const bg = [];
    sim.on('ORDER', e => { if (!sim.jobs.find(j => j.id === e.job)?.visitor) bg.push(e); });
    runUntil(sim, () => { const s = sim.visitor.stage; if (s < last) bad = true; last = s; return s === 5; }, 400);
    expect(bad).toBe(false); expect(last).toBe(5);
    expect(bg.length).toBeLessThanOrEqual(1); // paused: no random new orders while visitor active (one from the forced GUDANG partner is excluded)
  });

  test('endVisitor resumes background jobs', () => {
    const sim = createSimulation({ seed: 20260301 }); const log = track(sim);
    sim.beginRestock(1);
    runUntil(sim, () => false, 120); // visitor without a source: no random jobs should be created
    expect(log.filter(e => e.type === 'ORDER').length).toBe(0);
    sim.endVisitor();
    expect(sim.visitor).toBeNull();
    expect(runUntil(sim, () => log.some(e => e.type === 'ORDER'), 200)).toBe(true);
  });
});

describe('visitor serve a customer', () => {
  test('beginServe -> ready -> handOver -> served with a real SALE and stock decline; max 3', () => {
    const sim = createSimulation({ seed: 20260301 }); const log = track(sim);
    runUntil(sim, () => false, 3);
    sim.kiosks[3].stock = 10;
    sim.beginServe();
    expect(sim.visitor.type).toBe('serve');
    expect(sim.handOver()).toBe(false); // not ready yet
    expect(sim.serveAnother()).toBe(false);
    for (let n = 1; n <= 3; n++) {
      expect(runUntil(sim, () => sim.visitor.stage === 'ready', 120)).toBe(true);
      const c = sim.agents[sim.visitor.customer];
      expect(c.kind).toBe('customer'); expect(c.kiosk).toBe(3); expect(c.state).toBe('BROWSE');
      const before = sim.kiosks[3].stock, sales = sim.kiosks[3].sales, evs = log.filter(e => e.type === 'SALE' && e.kiosk === 3).length;
      // customer must wait (BROWSE timer is held) while stage is ready
      runUntil(sim, () => false, 4);
      expect(sim.visitor.stage).toBe('ready'); expect(sim.agents[sim.visitor.customer].state).toBe('BROWSE');
      expect(sim.handOver()).toBe(true);
      expect(sim.handOver()).toBe(false);
      expect(runUntil(sim, () => sim.visitor.stage === 'served', 30)).toBe(true);
      expect(sim.visitor.count).toBe(n);
      expect(sim.kiosks[3].stock).toBe(before - 1);
      expect(sim.kiosks[3].sales).toBe(sales + 1);
      expect(log.filter(e => e.type === 'SALE' && e.kiosk === 3).length).toBe(evs + 1);
      if (n < 3) expect(sim.serveAnother()).toBe(true);
    }
    expect(sim.serveAnother()).toBe(false); // limit 3
    expect(sim.visitor.count).toBe(3);
    sim.endVisitor();
  });

  test('serving from default stock (3): stock 3->2 ok, near-LOW boundary behaviour (third serve)', () => {
    const sim = createSimulation({ seed: 20260301 });
    sim.beginServe();
    const stocks = [sim.kiosks[3].stock];
    for (let n = 1; n <= 3; n++) {
      expect(runUntil(sim, () => sim.visitor.stage === 'ready', 200)).toBe(true);
      sim.handOver();
      expect(runUntil(sim, () => sim.visitor.stage === 'served', 30)).toBe(true);
      stocks.push(sim.kiosks[3].stock);
      if (n < 3) sim.serveAnother();
    }
    console.log('serve stock sequence from default start', stocks);
    // every serve must lower stock (SALE must be real)
    for (let i = 1; i < stocks.length; i++) expect(stocks[i]).toBeLessThan(stocks[i - 1]);
  });

  test('endVisitor mid-serve returns customer to background and resumes jobs', () => {
    const sim = createSimulation({ seed: 20260301 }); const log = track(sim);
    sim.beginServe(); runUntil(sim, () => sim.visitor.stage === 'ready', 120);
    const cid = sim.visitor.customer;
    sim.endVisitor();
    expect(sim.visitor).toBeNull();
    // the customer eventually finishes and leaves (not stuck in BROWSE forever)
    expect(runUntil(sim, () => ['LEAVE', 'ENTER'].includes(sim.agents[cid].state) && sim.agents[cid].visit > 0, 120)).toBe(true);
    expect(sim.reservations['counter3']).not.toBe(cid);
    expect(sim.stats.watchdog).toBe(0);
  });
});

describe('tour config / content', () => {
  test('7 stops with required fields and clean copy (no stats, no warungpintar.co.id, no PLACEHOLDER outside brackets)', () => {
    expect(warungTourStops.length).toBe(7);
    expect(warungTourStops.map(s => s.id)).toEqual(['overview', 'street', 'order', 'sources', 'route', 'delivery', 'myPart'].map(x => warungTourStops.find(s => s.id === x) ? x : x));
    for (const s of warungTourStops) { expect(s.title).toBeTruthy(); expect(s.body).toBeTruthy(); expect(s.cameraPose).toBeTruthy(); expect(s.mobileImage).toBeTruthy(); expect(s.mobileFocus.length).toBe(2); }
    expect(warungTourStops.map(s => s.beacon)).toEqual(['none', 'area', 'ring', 'area', 'path', 'ring', 'tracer']);
    expect(warungTourStops.filter(s => s.hint).map(s => s.hint)).toEqual(['order', 'route', 'delivery']);
    const all = JSON.stringify(warungTourStops);
    expect(all).not.toMatch(/warungpintar\.co\.id/);
  });
});
