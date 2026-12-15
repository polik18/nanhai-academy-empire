export type FactionId = 'jianguo' | 'guoyu' | 'kindergarten'
export type ResourceKind = 'books' | 'materials' | 'snacks'
export type Team = 0 | 1
export type UnitKind = 'scout' | 'builder' | 'champion'
export type BuildingKind = 'base' | 'workshop'

export const WORLD = { width: 1200, height: 720 }
export const FACTIONS: Record<FactionId, { name: string; subtitle: string; color: string; building: number; gather: number; speed: number; cost: number }> = {
  jianguo: { name: '建國中學', subtitle: '堅實工程 · 穩健控場', color: '#59a9ed', building: 1.2, gather: 1, speed: 1, cost: 1 },
  guoyu: { name: '國語實小', subtitle: '高效協作 · 資源優勢', color: '#f8bd67', building: 1, gather: 1.2, speed: 1, cost: 1 },
  kindergarten: { name: '實小附幼', subtitle: '玩具奇兵 · 靈活機動', color: '#df8ee8', building: .9, gather: 1, speed: 1.2, cost: .85 }
}

type Point = { x: number; y: number }
export type Unit = Point & { id: number; team: Team; kind: UnitKind; hp: number; maxHp: number; speed: number; damage: number; range: number; target: Point | null; targetId: number | null; harvestId: number | null; carry: number; cooldown: number }
export type Building = Point & { id: number; team: Team; kind: BuildingKind; hp: number; maxHp: number; buildProgress: number }
export type ResourceNode = Point & { id: number; kind: ResourceKind; amount: number; maxAmount: number }
export type Wallet = Record<ResourceKind, number>
export type Winner = Team | null

const UNIT_STATS: Record<UnitKind, { hp: number; speed: number; damage: number; range: number; cost: Wallet }> = {
  scout: { hp: 80, speed: 75, damage: 9, range: 22, cost: { books: 0, materials: 0, snacks: 35 } },
  builder: { hp: 65, speed: 67, damage: 5, range: 21, cost: { books: 0, materials: 20, snacks: 25 } },
  champion: { hp: 130, speed: 61, damage: 17, range: 25, cost: { books: 45, materials: 25, snacks: 55 } }
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const other = (team: Team): Team => team === 0 ? 1 : 0

export class Game {
  faction: FactionId
  units: Unit[] = []
  buildings: Building[] = []
  resources: ResourceNode[] = []
  wallets: [Wallet, Wallet] = [{ books: 80, materials: 120, snacks: 100 }, { books: 80, materials: 120, snacks: 100 }]
  selected = new Set<number>()
  tick = 0
  elapsed = 0
  flagOwner: Team | null = null
  flagProgress = 0
  winner: Winner = null
  log: string[] = []
  private nextId = 1
  private aiTimer = 0

  constructor(faction: FactionId) {
    this.faction = faction
    this.addBuilding(0, 'base', 135, 570)
    this.addBuilding(1, 'base', 1065, 150)
    this.addUnit(0, 'builder', 190, 540)
    this.addUnit(0, 'builder', 155, 515)
    this.addUnit(0, 'scout', 225, 585)
    this.addUnit(1, 'builder', 1010, 180)
    this.addUnit(1, 'builder', 1045, 205)
    this.addUnit(1, 'scout', 975, 135)
    const nodes: Array<[ResourceKind, number, number]> = [
      ['books', 310, 450], ['books', 885, 270], ['books', 520, 230], ['books', 680, 490],
      ['materials', 290, 630], ['materials', 900, 90], ['materials', 470, 540], ['materials', 730, 180],
      ['snacks', 350, 290], ['snacks', 850, 430], ['snacks', 545, 620], ['snacks', 655, 100]
    ]
    nodes.forEach(([kind, x, y]) => this.resources.push({ id: this.nextId++, kind, x, y, amount: 250, maxAmount: 250 }))
    this.note('歡迎來到南海學園。選取單位，右鍵下達指令。')
  }

  private note(message: string) { this.log.unshift(message); this.log = this.log.slice(0, 5) }
  private profile(team: Team) { return FACTIONS[team === 0 ? this.faction : 'jianguo'] }
  private addUnit(team: Team, kind: UnitKind, x: number, y: number) {
    const s = UNIT_STATS[kind]; const p = this.profile(team)
    const unit: Unit = { id: this.nextId++, team, kind, x, y, hp: s.hp, maxHp: s.hp, speed: s.speed * p.speed, damage: s.damage, range: s.range, target: null, targetId: null, harvestId: null, carry: 0, cooldown: 0 }
    this.units.push(unit); return unit
  }
  private addBuilding(team: Team, kind: BuildingKind, x: number, y: number) {
    const hp = (kind === 'base' ? 650 : 270) * this.profile(team).building
    const building: Building = { id: this.nextId++, team, kind, x, y, hp, maxHp: hp, buildProgress: 1 }
    this.buildings.push(building); return building
  }
  private pay(team: Team, cost: Wallet): boolean {
    const w = this.wallets[team]
    if (w.books < cost.books || w.materials < cost.materials || w.snacks < cost.snacks) return false
    w.books -= cost.books; w.materials -= cost.materials; w.snacks -= cost.snacks; return true
  }
  recruit(kind: UnitKind, buildingId?: number) {
    if (this.winner !== null) return false
    const b = this.buildings.find(v => v.id === buildingId && v.team === 0) ?? this.buildings.find(v => v.team === 0 && v.kind === (kind === 'champion' ? 'workshop' : 'base'))
    if (!b || (kind === 'champion' && b.kind !== 'workshop')) { this.note('先建造工坊才能招募進階隊員。'); return false }
    const base = UNIT_STATS[kind].cost, factor = this.profile(0).cost
    const cost = { books: Math.ceil(base.books * factor), materials: Math.ceil(base.materials * factor), snacks: Math.ceil(base.snacks * factor) }
    if (!this.pay(0, cost)) { this.note('資源不足，請派建造隊採集。'); return false }
    this.addUnit(0, kind, clamp(b.x + 57, 25, WORLD.width - 25), clamp(b.y + 50, 25, WORLD.height - 25))
    this.note(`已招募${kind === 'builder' ? '建造隊' : kind === 'champion' ? '菁英隊' : '探索隊'}。`)
    return true
  }
  buildWorkshop() {
    if (this.winner !== null) return false
    const builders = this.units.filter(u => this.selected.has(u.id) && u.team === 0 && u.kind === 'builder')
    if (!builders.length) { this.note('請先選取建造隊。'); return false }
    if (!this.pay(0, { books: 25, materials: 90, snacks: 0 })) { this.note('建造工坊需要 25 書本、90 材料。'); return false }
    const lead = builders[0]
    const x = clamp(lead.x + 70, 45, WORLD.width - 45), y = clamp(lead.y - 52, 45, WORLD.height - 45)
    this.addBuilding(0, 'workshop', x, y)
    this.note('工坊建成！現在可招募菁英隊。')
    return true
  }
  selectAt(x: number, y: number, extend = false) {
    const u = [...this.units].reverse().find(v => v.team === 0 && dist(v, { x, y }) < 21)
    if (!extend) this.selected.clear()
    if (u) { if (extend && this.selected.has(u.id)) this.selected.delete(u.id); else this.selected.add(u.id); return }
    const b = this.buildings.find(v => v.team === 0 && dist(v, { x, y }) < (v.kind === 'base' ? 45 : 35))
    if (b) this.selected.add(b.id)
  }
  selectRect(a: Point, b: Point, extend = false) {
    if (!extend) this.selected.clear()
    for (const u of this.units) if (u.team === 0 && u.x >= Math.min(a.x, b.x) && u.x <= Math.max(a.x, b.x) && u.y >= Math.min(a.y, b.y) && u.y <= Math.max(a.y, b.y)) this.selected.add(u.id)
  }
  selectAllUnits() { this.selected = new Set(this.units.filter(u => u.team === 0).map(u => u.id)) }
  command(x: number, y: number) {
    if (this.winner !== null) return
    const target = this.units.find(u => u.team === 1 && dist(u, { x, y }) < 22) ?? this.buildings.find(b => b.team === 1 && dist(b, { x, y }) < 45)
    const node = this.resources.find(n => n.amount > 0 && dist(n, { x, y }) < 28)
    let count = 0
    for (const u of this.units) {
      if (!this.selected.has(u.id)) continue
      u.targetId = target?.id ?? null
      u.harvestId = !target && node && u.kind === 'builder' ? node.id : null
      u.target = !target && !u.harvestId ? { x: clamp(x, 18, WORLD.width - 18), y: clamp(y, 18, WORLD.height - 18) } : null
      count++
    }
    if (count) this.note(target ? `已下達競賽指令（${count} 隊）。` : node ? `已派遣 ${count} 隊前往資源點。` : `已派遣 ${count} 隊移動。`)
  }
  private move(u: Unit, p: Point, dt: number, gap: number) {
    const d = dist(u, p)
    if (d <= gap) return true
    const step = Math.min(u.speed * dt, d - gap)
    u.x += (p.x - u.x) / d * step; u.y += (p.y - u.y) / d * step
    return false
  }
  update(dt: number) {
    if (this.winner !== null) return
    dt = Math.min(dt, .1); this.elapsed += dt; this.tick++
    for (const u of this.units) {
      u.cooldown = Math.max(0, u.cooldown - dt)
      const node = this.resources.find(n => n.id === u.harvestId && n.amount > 0)
      if (node) {
        if (this.move(u, node, dt, 26)) continue
        const amount = Math.min(node.amount, 13 * this.profile(u.team).gather * dt)
        node.amount -= amount; this.wallets[u.team][node.kind] += amount
        continue
      }
      if (u.harvestId && !node) u.harvestId = null
      const enemy = this.units.find(v => v.id === u.targetId && v.team !== u.team) ?? this.buildings.find(v => v.id === u.targetId && v.team !== u.team)
      if (enemy) {
        if (this.move(u, enemy, dt, u.range + ('kind' in enemy && (enemy.kind === 'base' || enemy.kind === 'workshop') ? 30 : 10))) continue
        if (u.cooldown <= 0) { enemy.hp -= u.damage; u.cooldown = .8 }
        continue
      }
      if (u.targetId) u.targetId = null
      if (u.target && this.move(u, u.target, dt, 4)) u.target = null
      if (!u.target && !u.harvestId && !u.targetId) {
        const nearby = this.units.find(v => v.team !== u.team && dist(u, v) < 90)
        if (nearby) u.targetId = nearby.id
      }
    }
    const defeatedBases = this.buildings.filter(b => b.kind === 'base' && b.hp <= 0)
    if (defeatedBases.length) { this.winner = other(defeatedBases[0].team); this.note(this.winner === 0 ? '勝利！成功守護學園榮耀。' : '本局結束，重新整隊再出發！'); return }
    this.units = this.units.filter(u => u.hp > 0)
    this.buildings = this.buildings.filter(b => b.hp > 0)
    for (const id of this.selected) if (!this.units.some(u => u.id === id) && !this.buildings.some(b => b.id === id)) this.selected.delete(id)
    const near = this.units.filter(u => dist(u, { x: 600, y: 360 }) < 70)
    const a = near.filter(u => u.team === 0).length, b = near.filter(u => u.team === 1).length
    const nextOwner: Team | null = a > b ? 0 : b > a ? 1 : null
    if (nextOwner !== null) {
      if (this.flagOwner !== nextOwner) { this.flagOwner = nextOwner; this.flagProgress = 0; this.note(nextOwner === 0 ? '已佔領中央旗台！' : '對手佔領了中央旗台！') }
      this.flagProgress += dt
      if (this.flagProgress >= 90) { this.winner = nextOwner; this.note(nextOwner === 0 ? '勝利！旗台榮耀屬於你。' : '旗台被對手守住了，本局結束。') }
    }
    this.aiTimer += dt
    if (this.aiTimer >= 6) { this.aiTimer = 0; this.aiTurn() }
  }
  private aiTurn() {
    const ai = this.units.filter(u => u.team === 1), w = this.wallets[1]
    for (const u of ai.filter(u => u.kind === 'builder' && !u.harvestId)) {
      const node = this.resources.filter(n => n.amount > 0).sort((a, b) => dist(u, a) - dist(u, b))[0]
      if (node) u.harvestId = node.id
    }
    if (w.snacks >= 35 && ai.length < 18) { w.snacks -= 35; const offset = (this.tick % 3) * 14; const n = this.addUnit(1, 'scout', 1000 + offset, 180 + offset); n.target = { x: 600, y: 360 } }
    for (const u of ai.filter(u => u.kind !== 'builder' && !u.targetId)) {
      const target = this.units.filter(v => v.team === 0).sort((a, b) => dist(u, a) - dist(u, b))[0]
      if (target && dist(u, target) < 130) u.targetId = target.id
      else u.target = { x: 600, y: 360 }
    }
  }
}
