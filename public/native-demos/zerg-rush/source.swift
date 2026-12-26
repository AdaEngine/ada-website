import Foundation

extension Combat {
    mutating func shoot(_ press: Bool, delay: Double = 0) {
        let heavy = gun == 1
        cd = (heavy ? 0.365 : 0.1) + (press ? 0 : cadence)
        rounds[gun] -= 1
        kick = min(1.6, kick + (heavy ? 1.24 : 0.46))
        flash = heavy ? 0.081 : 0.045
        emit(heavy ? .cannon : .gun)
        if rounds[gun] == (heavy ? 1 : 6) { emit(.click) }
        // A button event can wait for an update. Judge the edge on the audio
        // timeline without rewinding the simulation, visuals or held fire.
        let hitBeat = press ? beat - min(0.12, max(0, delay)) / Rhythm.period : beat
        let n = Int(hitBeat.rounded())
        if press {
            grade = lastBeat == n ? 0 : Rhythm.grade(hitBeat, gentle: gentle)
            strikeBonus = grade
            presses += 1
            if grade > 0 {
                lastBeat = n
                accents += 1
            } else {
                chain = 0
            }
            lastMark = 0.31
        }
        let bonus = press ? strikeBonus : (n == lastBeat && abs(Rhythm.error(beat)) < 0.155 ? strikeBonus : 0)
        let d = gaze
        let wall = Arena.wall(eye, d)
        var distance = wall
        var contacts: [(index: Int, damage: Int, head: Bool)] = []
        let boost: Float = bonus == 2 ? 4 : bonus == 1 ? 2 : 1
        for (i, f) in foes.enumerated() {
            let axis = f.center - eye
            let depth = dot(d, axis)
            if depth <= 0 { continue }
            let miss = d * depth - axis
            let spread: Float = heavy ? min(depth * 0.149, 2.1) : 0
            let radius = f.radius + spread + (gentle ? 0.18 : 0)
            let h = V(miss.x, miss.y - limit(miss.y, -f.radius * 0.87, f.radius * 0.87), miss.z)
            let separation = dot(h, h)
            let inside = radius * radius - separation
            if inside < 0 { continue }
            // The point under the reticle can be exposed above a low crate
            // even when the centre of the capsule is hidden. Require a clear
            // line to the centre only for a cone or aim-assist contact.
            let direct = separation <= f.radius * f.radius && depth < wall
            if !direct && Arena.wall(eye, unit(axis)) < length(axis) - 0.02 { continue }
            let hit = max(0, depth - (direct ? sqrt(f.radius * f.radius - separation) : min(f.radius, sqrt(inside))))
            if !heavy {
                guard hit < distance else { continue }
                contacts.removeAll(keepingCapacity: true)
            }
            distance = min(distance, hit)
            let head = miss.y > 0.49 * f.kind.size && length(h) < f.radius
            let cone = 1 - 0.69 * limit((length(h) - f.radius) / max(spread, 0.01), 0, 1)
            let amount: Float = heavy ? max(31, 96 - max(0, depth - 7) * 4) * cone : 14
            contacts.append((i, Int(amount * boost * (head ? 1.45 : 1)), head))
        }
        target = eye + d * distance
        tracerOrigin = eye + d * 1.17 + right * 0.25 - up * 0.17
        let casing = eye + right * 0.335 + d * 0.44 - up * 0.137
        let throwVelocity =
            right * (heavy ? 2.12 : 2.66) + up * (1.71 + 0.32 * cos(elapsed * 19)) + d * 0.32 + velocity * 0.37
        sparks.append(Spark(p: casing, v: throwVelocity, life: 1.75, width: heavy ? 0.085 : 0.064, kind: 3))
        if !contacts.isEmpty {
            if press && grade > 0 {
                chain += 1
                peak = max(peak, chain)
            }
            marker = 0.13
            frag = false
            for hit in contacts.reversed() {
                let i = hit.index
                foes[i].hp -= hit.damage
                foes[i].flash = 0.095
                score += (hit.head ? 25 : 10) * multiplier
                if foes[i].hp <= 0 {
                    frag = true
                    let f = foes.remove(at: i)
                    let delta = eye - f.center
                    husks.append(
                        EmberHusk(
                            spawnID: f.spawnID, species: f.kind, origin: f.p, floor: Arena.ground(f.p),
                            yaw: f.heading ?? atan2(delta.x, -delta.z), demonMotion: f.demonMotion(at: beat)))
                    burst(f.center, 38, 1)
                    burst(f.center, 15, 2)
                    score += 100 * multiplier
                    kills += 1
                    if bonus > 0 { health = min(100, health + (gentle ? 8 : 5)) }
                } else {
                    if heavy && foes[i].kind != .conductor {
                        foes[i].dash += flat(d) * (bonus > 0 ? 9 : 4)
                    }
                    burst(heavy ? foes[i].center : target, 7, 0)
                }
            }
            emit(frag ? .death : .impact)
        } else {
            if press { chain = 0 }
            if distance < 90 { burst(target - d * 0.04, 6, 0) }
        }
    }

    mutating func damage(_ source: V, _ amount: Int) {
        guard wound < 0.13, dashCD < 1.12 else { return }
        wound = 0.46
        let v = unit(flat(source - player))
        painDir = atan2(dot(v, right), dot(v, unit(flat(gaze))))
        health = max(0, health - (gentle ? amount / 2 : amount))
        chain = 0
        emit(.hurt, at: source)
    }
    func steer(_ f: inout Foe) {
        let delta = eye - f.center
        let range = length(delta)
        let toPlayer = unit(flat(delta))
        f.clear = Arena.wall(f.center, unit(delta)) > range - 0.02
        let flying = f.kind == .seer
        let facing: Float = f.spawnID.isMultiple(of: 2) ? 1 : -1
        let lateral = V(toPlayer.z, 0, -toPlayer.x) * facing
        // Eye contact across a gallery does not imply a walkable path.
        let climb = !flying && !Arena.canWalk(f.p, toPlayer, length(flat(delta)) - 0.07)
        if !f.clear || climb {
            f.direction = unit(flat(pursuit.waypoint(f.p, player) - f.p))
        } else if flying {
            let strafe = sin(f.born * 1.35 + Float(f.spawnID) * 1.6)
            f.direction = toPlayer * limit((range - 12) / 4, -0.86, 1) + lateral * strafe * 0.76
        } else if range < f.radius + 0.96 {
            f.direction = .zero
        } else if f.kind == .hound && range > 4 && f.p.y < 0.42 && player.y < 0.42 {
            let sweep = limit((range - 4) * 0.07, 0, 0.54)
            let lead = flat(velocity) * (gentle ? 0.1 : 0.24)
            let flank: Float = f.spawnID.isMultiple(of: 3) ? 0 : sweep
            f.direction = unit(flat(delta) + lead + lateral * (flank * range))
            if !Arena.canWalk(f.p, f.direction, 2) { f.direction = toPlayer }
        } else {
            f.direction = toPlayer
        }
        f.cooldown = 0.055 + Float(f.spawnID % 5) * 0.004
    }

    mutating func engage(_ f: inout Foe) {
        let now = Int(floor(beat))
        let delta = eye - f.center
        let range = length(delta)
        let boss = f.kind == .conductor
        let reach = f.kind.size * 1.95 + 0.38
        if f.intent == nil {
            guard now >= f.nextAttack - 1, f.clear, f.born > 0.48 else { return }
            if range < reach + 0.48 && f.kind != .seer {
                f.intent = .swipe
            } else if f.kind == .seer || boss {
                f.intent = .volley
            } else if f.kind == .guardDog && range < 14 {
                f.intent = .charge
            } else {
                return
            }
            // Freeze aim for the windup. A sidestep on the beat evades even a close volley.
            f.aim = unit(delta)
            f.nextAttack = max(f.nextAttack, Int(ceil(beat + 0.68)))
            f.animationWindupBeats = Double(f.nextAttack) - beat
            if f.intent == .charge { emit(.roar, at: f.center) }
            if f.intent == .swipe { emit(.claw, at: f.center) }
        }
        f.telegraph = limit(1 - Float(Double(f.nextAttack) - beat), 0.05, 1)
        guard let intent = f.intent, now >= f.nextAttack else { return }
        f.strikeIntent = intent
        f.intent = nil
        f.telegraph = 0
        f.strike = Foe.strikeDuration
        f.recovery = 0.21
        let slow = gentle ? 2 : 0
        switch intent {
        case .swipe:
            if range < reach && dot(f.aim, unit(delta)) > 0.44 && Arena.wall(f.center, unit(delta)) >= range - 0.02 {
                damage(f.p, boss ? 26 : 13)
            }
            f.nextAttack = now + 4 + slow
        case .charge:
            f.dash = unit(flat(f.aim)) * 40
            f.charging = true
            f.nextAttack = now + 2 + slow
        case .volley:
            let spread = boss ? (f.hp <= f.kind.vitality(cycle: cycles) / 2 ? 3 : 2) : 0
            let speed: Float = (boss ? 15 : 10) * (gentle ? 0.75 : 1)
            for i in -spread...spread {
                let v = unit(f.aim + V(f.aim.z, 0, -f.aim.x) * (Float(i) * 0.18))
                bolts.append(Bolt(p: f.center, v: v * speed))
            }
            emit(.salvo, at: f.center)
            f.nextAttack = now + (boss ? 4 : 7) + slow
        }
    }

    mutating func updateFoes(_ dt: Float) {
        pursuit.update(player)
        for i in foes.indices {
            var f = foes[i]
            f.born += dt
            f.flash = max(0, f.flash - dt)
            f.strike = max(0, f.strike - dt)
            f.recovery = max(0, f.recovery - dt)
            f.cooldown -= dt
            if f.cooldown <= 0 { steer(&f) }
            engage(&f)
            let toward = f.intent != nil || f.charging ? f.aim : (f.clear ? player - f.p : f.direction)
            let angle = atan2(toward.x, -toward.z)
            let turn = angle - (f.heading ?? angle)
            f.heading = (f.heading ?? angle) + limit(atan2(sin(turn), cos(turn)), -dt * 9, dt * 9)
            var repel = V.zero
            for j in foes.indices where j != i && abs(f.p.y - foes[j].p.y) < 1.9 {
                let diff = flat(f.p - foes[j].p)
                let span = f.radius + foes[j].radius + 0.25
                let d2 = dot(diff, diff)
                if d2 < span * span {
                    let dist = sqrt(d2)
                    let axis = dist < 0.01 ? V(i < j ? -1 : 1, 0, 0) : diff / dist
                    repel += axis * (span - dist) * 6
                }
            }
            let separation = flat(f.p - player)
            let gap = length(separation)
            if abs(f.p.y - player.y) < 1.6 && gap < f.radius + 0.52 {
                repel += unit(separation) * (f.radius + 0.52 - gap) * 17
            }
            let speed = f.kind.pace * (gentle ? 0.79 : 1) * (1 + 0.07 * Float(min(cycles, 5)))
            let brake: Float = f.recovery > 0 || f.intent != nil ? 0.1 : 1
            f.strideSpeed += (speed * brake - f.strideSpeed) * min(1, dt * 12)
            let shift = (f.direction * f.strideSpeed + repel + f.dash) * dt
            f.dash *= exp(-dt * 5.2)
            let before = f.p
            f.p = Arena.move(f.p, shift - vertical * (dt * 9), radius: 0.43)
            if f.charging {
                if length(f.center - eye) < 1.76
                    && Arena.wall(f.center, unit(eye - f.center)) >= length(eye - f.center) - 0.02
                {
                    damage(f.p, 18)
                    f.dash = .zero
                    f.recovery = 0.48
                }
                f.charging = length(f.dash) > 6
            }
            if f.kind == .seer { f.p.y = max(f.p.y, 2.5 + 0.43 * sin(f.born * 2.8) + player.y * 0.59) }
            let travel = length(flat(f.p - before))
            f.stride += travel * 2.43 / f.kind.size
            let blend = min(1, travel / max(0.00001, dt * speed * 0.86))
            f.gait += (blend - f.gait) * min(1, dt * 14)
            foes[i] = f
        }
        for i in bolts.indices.reversed() {
            bolts[i].p += bolts[i].v * dt
            bolts[i].age += dt
            let b = bolts[i]
            let point = player + vertical * limit(b.p.y - player.y, 0.28, 1.62)
            let contact = length(b.p - point) < 0.63
            if !b.passed && dot(b.v, b.p - eye) >= 0 {
                bolts[i].passed = true
                if !contact && elapsed >= nextPass && length(b.p - eye) < 2.85 {
                    emit(.flyby, at: b.p)
                    nextPass = elapsed + 0.18
                }
            }
            if contact || b.p.y < Arena.ground(b.p, r: 0.12) || b.age > 6 {
                if contact { damage(b.p - b.v, 17) }
                burst(b.p, 9, 1)
                bolts.remove(at: i)
            }
        }
    }
    mutating func burst(_ p: V, _ count: Int, _ kind: Int) {
        guard sparks.count < 330 else { return }
        for _ in 0..<count {
            let speed: Float = kind == 2 ? 4 : 7
            let v = V(random(), random() + 0.38, random()) * speed
            let life = (0.48 + 0.34 * random()) * (kind == 0 ? 0.55 : 1)
            let size: Float = kind == 2 ? 0.14 : 0.022 + 0.012 * random()
            sparks.append(Spark(p: p, v: v, life: life, width: size, kind: kind))
        }
    }
    mutating func updateEffects(_ dt: Float) {
        if !husks.isEmpty {
            for i in husks.indices { husks[i].age += dt }
            husks.removeAll { $0.age >= $0.duration }
        }
        for i in sparks.indices {
            sparks[i].life -= dt
            sparks[i].v.y -= 15 * dt
            let old = sparks[i].p
            let proposed = old + sparks[i].v * dt
            if sparks[i].kind == 3 {
                let hit = Arena.move(old, sparks[i].v * dt, radius: 0.025, step: 0.02)
                if abs(hit.x - proposed.x) > 0.001 { sparks[i].v.x *= -0.37 }
                if abs(hit.z - proposed.z) > 0.001 { sparks[i].v.z *= -0.37 }
                sparks[i].p = hit
            } else {
                sparks[i].p = proposed
            }
            let ground = sparks[i].kind == 3 ? Arena.ground(sparks[i].p, r: 0.025) : 0
            if sparks[i].p.y < ground + 0.04 {
                if sparks[i].kind == 3 && sparks[i].v.y < -4 && elapsed >= nextClink {
                    emit(.clink, at: sparks[i].p)
                    nextClink = elapsed + 0.25
                }
                sparks[i].v.y = abs(sparks[i].v.y) * 0.38
                sparks[i].p.y = ground + 0.05
                if sparks[i].kind == 3 { sparks[i].v *= V(0.61, 1, 0.61) }
            }
        }
        sparks.removeAll { $0.life <= 0 }
    }
}
